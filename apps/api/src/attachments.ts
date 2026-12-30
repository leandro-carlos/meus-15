import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { writeFile, unlink } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import convertHeic from 'heic-convert';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import { hash, HttpError, idParam, idempotent, ownedItem, transaction, uuid, type AppOptions } from './app.js';

interface AttachmentRow {
  id:string; item_id:string; target:'item'|'payment'|'refund'; target_id:string; kind:string; description:string;
  name:string; mime:string; size:number; preview_size:number; storage_key:string; preview_key:string|null; created_at:Date;
}
function metadata(row: AttachmentRow) {
  return { id:row.id,itemId:row.item_id,paymentId:row.target==='payment'?row.target_id:null,refundId:row.target==='refund'?row.target_id:null,
    kind:row.kind,description:row.description,name:row.name,mime:row.mime,size:row.size,previewSize:row.preview_size,
    previewAvailable:row.mime==='application/pdf'||row.mime.startsWith('image/'),createdAt:row.created_at };
}
const allowed = new Map([['image/jpeg',10],['image/png',10],['image/webp',10],['image/heic',15],['image/heif',15],['image/heic-sequence',15],['image/heif-sequence',15],['application/pdf',20]]);
const filename = z.string().trim().min(1).max(240).refine(name=>!/[\u0000-\u001f\u007f/\\]/.test(name),'Nome de arquivo inválido.');

export async function registerAttachments(app: FastifyInstance, options: AppOptions) {
  const { pool,storageDir } = options;
  app.get('/api/v1/anexos', async request => {
    const query = z.object({itemId:uuid.optional(),paymentId:uuid.optional(),refundId:uuid.optional()}).parse(request.query);
    if (!query.itemId && !query.paymentId && !query.refundId) throw new HttpError(400,'Informe o item, pagamento ou devolução.');
    const result = await pool.query('SELECT * FROM attachments WHERE owner_id=$1 AND deleted_at IS NULL AND ($2::uuid IS NULL OR item_id=$2) AND ($3::uuid IS NULL OR (target=\'payment\' AND target_id=$3)) AND ($4::uuid IS NULL OR (target=\'refund\' AND target_id=$4)) ORDER BY created_at,id', [request.ownerId,query.itemId??null,query.paymentId??null,query.refundId??null]);
    return result.rows.map(metadata);
  });
  app.post('/api/v1/anexos', async (request,reply) => {
    const fields:Record<string,string> = {};
    let bytes:Buffer|undefined; let name = '';
    for await (const part of request.parts()) {
      if (part.type==='file') {
        if (part.fieldname!=='file' || bytes) throw new HttpError(400,'Envie um arquivo por vez.');
        name = filename.parse(part.filename); bytes = await part.toBuffer();
        if (part.file.truncated) throw new HttpError(413,'Arquivo maior que o permitido.');
      } else {
        if (fields[part.fieldname] !== undefined || typeof part.value!=='string') throw new HttpError(400,'Campo inválido ou repetido.');
        fields[part.fieldname] = part.value;
      }
    }
    if (!bytes?.length) throw new HttpError(400,'Selecione um arquivo.');
    const input = z.object({ itemId:uuid,paymentId:uuid.optional(),refundId:uuid.optional(),kind:z.string().trim().min(1).max(100),description:z.string().trim().max(2000).optional().default('') }).strict().parse(fields);
    if (input.paymentId && input.refundId) throw new HttpError(400,'O arquivo deve ter somente um vínculo.');
    let type:Awaited<ReturnType<typeof fileTypeFromBuffer>>;
    try { type=await fileTypeFromBuffer(bytes); } catch { throw new HttpError(400,'Arquivo incompleto ou formato inválido.'); }
    const limit = type && allowed.get(type.mime);
    if (!type || !limit) throw new HttpError(400,'Formato inválido. Use JPG, PNG, WebP, HEIC/HEIF ou PDF.');
    if (bytes.length > limit*1024*1024) throw new HttpError(413,`Este formato aceita no máximo ${limit} MB.`);
    const uploaded: string[] = [];
    let committed = false;
    try {
      const result = await transaction(pool, client=>idempotent(client,request,{...input,name,hash:hash(bytes!.toString('base64'))},async()=> {
        const item = await ownedItem(client,request.ownerId,input.itemId,true);
        const payment = input.paymentId && item.payments.find(row=>row.id===input.paymentId);
        const refund = input.refundId && item.refunds.find(row=>row.id===input.refundId);
        if ((input.paymentId && !payment) || (input.refundId && !refund)) throw new HttpError(404,'Pagamento ou devolução não encontrado neste item.');
        if (payment && payment.deletedAt) throw new HttpError(400,'O pagamento está excluído; seus comprovantes anteriores continuam no histórico.');
        let original = bytes!; let mime = type.mime; let preview:Buffer|undefined;
        if (mime.startsWith('image/')) {
          try {
            const viewable = mime.includes('hei') ? Buffer.from(await convertHeic({buffer:original,format:'JPEG',quality:0.85})) : original;
            preview = await sharp(viewable,{limitInputPixels:60000000}).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
          } catch { throw new HttpError(422,mime.includes('hei')?'Não foi possível converter este HEIC/HEIF. Exporte a foto como JPG e tente novamente.':'Não foi possível abrir esta imagem. Envie uma imagem válida.'); }
          if (!input.paymentId && !input.refundId && ['foto_referencia','reference','reference_photo'].includes(input.kind)) { original=preview; mime='image/webp'; preview=undefined; name=`${name.replace(/\.[^.]+$/,'')}.webp`; }
        }
        const id=randomUUID(); const storageKey=randomUUID(); const previewKey=preview?randomUUID():null;
        const path=resolve(storageDir,storageKey); uploaded.push(path); await writeFile(path,original,{flag:'wx',mode:0o600});
        if (preview && previewKey) { const previewPath=resolve(storageDir,previewKey); uploaded.push(previewPath); await writeFile(previewPath,preview,{flag:'wx',mode:0o600}); }
        const target=input.paymentId?'payment':input.refundId?'refund':'item';
        const row = (await client.query('INSERT INTO attachments(id,owner_id,item_id,target,target_id,kind,description,name,mime,size,preview_size,storage_key,preview_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *',[id,request.ownerId,input.itemId,target,input.paymentId??input.refundId??input.itemId,input.kind,input.description,name,mime,original.length,preview?.length??0,storageKey,previewKey])).rows[0];
        return metadata(row);
      },201));
      committed=true; return reply.code(201).send(result);
    } finally { if (!committed) await Promise.all(uploaded.map(path=>unlink(path).catch(()=>{}))); }
  });
  app.get('/api/v1/anexos/:id',async request=> {
    const row=(await pool.query('SELECT * FROM attachments WHERE owner_id=$1 AND id=$2 AND deleted_at IS NULL',[request.ownerId,idParam(request)])).rows[0];
    if (!row) throw new HttpError(404,'Arquivo não encontrado.'); return metadata(row);
  });
  app.patch('/api/v1/anexos/:id',async request=> {
    const input=z.object({name:filename.optional(),description:z.string().trim().max(2000).optional()}).strict().refine(row=>row.name!==undefined||row.description!==undefined).parse(request.body);
    const row=(await pool.query('UPDATE attachments SET name=COALESCE($3,name),description=COALESCE($4,description) WHERE owner_id=$1 AND id=$2 AND deleted_at IS NULL RETURNING *',[request.ownerId,idParam(request),input.name??null,input.description??null])).rows[0];
    if (!row) throw new HttpError(404,'Arquivo não encontrado.'); return metadata(row);
  });
  app.delete('/api/v1/anexos/:id',async(request,reply)=> {
    // Audit originals remain private on disk; retained bytes count toward storage usage.
    const result=await pool.query('UPDATE attachments SET deleted_at=now() WHERE owner_id=$1 AND id=$2 AND deleted_at IS NULL',[request.ownerId,idParam(request)]);
    if (!result.rowCount) throw new HttpError(404,'Arquivo não encontrado.'); return reply.code(204).send();
  });
  app.get('/api/v1/anexos/:id/conteudo',async(request,reply)=> {
    const query=z.object({preview:z.enum(['true','false']).optional()}).parse(request.query);
    const row=(await pool.query('SELECT * FROM attachments WHERE owner_id=$1 AND id=$2 AND deleted_at IS NULL',[request.ownerId,idParam(request)])).rows[0] as AttachmentRow|undefined;
    if (!row) throw new HttpError(404,'Arquivo não encontrado.');
    const preview=query.preview==='true'&&row.preview_key;
    const display=query.preview==='true'?'inline':'attachment';
    reply.header('content-disposition',`${display}; filename="arquivo"; filename*=UTF-8''${encodeURIComponent(row.name).replace(/'/g,'%27')}`);
    reply.header('x-content-type-options','nosniff').header('cache-control','private, no-store').header('content-security-policy',"default-src 'none'; sandbox");
    return reply.type(preview?'image/webp':row.mime).send(createReadStream(resolve(storageDir,preview||row.storage_key)));
  });
}
