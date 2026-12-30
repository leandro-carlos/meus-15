import Fastify, { type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import argon2 from 'argon2';
import { Pool, type PoolClient } from 'pg';
import { z, ZodError } from 'zod';
import * as domain from '@meus-15/shared';
import type { Item } from '@meus-15/shared';
import { registerAttachments } from './attachments.js';

z.config(z.locales.ptBR());

declare module 'fastify' {
  interface FastifyRequest { ownerId: string; sessionHash: string; csrfToken: string; email: string }
}
export interface AppOptions { pool: Pool; origin: string; storageDir: string; secureCookie: boolean; logger?: boolean }
export class HttpError extends Error {
  constructor(public statusCode: number, message: string) { super(message); }
}
export const hash = (text: string) => createHash('sha256').update(text).digest('hex');
export const uuid = z.uuid();
export function idParam(request: FastifyRequest, key = 'id') { return uuid.parse((request.params as Record<string,string>)[key]); }
export function financial<T>(action: () => T): T {
  try { return action(); } catch (error) { if (error instanceof ZodError) throw error; throw new HttpError(400, error instanceof Error ? error.message : 'Operação inválida.'); }
}
export async function transaction<T>(pool: Pool, operation: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try { await client.query('BEGIN'); const value = await operation(client); await client.query('COMMIT'); return value; }
  catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
export async function ownedItem(client: Pool | PoolClient, ownerId: string, id: string, lock = false): Promise<Item> {
  const result = await client.query(`SELECT data FROM items WHERE owner_id=$1 AND id=$2${lock ? ' FOR UPDATE' : ''}`, [ownerId,id]);
  if (!result.rowCount) throw new HttpError(404, 'Item não encontrado.');
  return result.rows[0].data as Item;
}
export async function idempotent<T>(client: PoolClient, request: FastifyRequest, payload: unknown, action: () => Promise<T>, status = 200): Promise<T> {
  const key = z.string().min(8).max(200).parse(request.headers['idempotency-key']);
  const fingerprint = hash(JSON.stringify([request.method, request.url, payload]));
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${request.ownerId}:${key}`]);
  const previous = await client.query('SELECT fingerprint,response FROM idempotency WHERE owner_id=$1 AND key=$2', [request.ownerId,key]);
  if (previous.rowCount) {
    if (previous.rows[0].fingerprint !== fingerprint) throw new HttpError(409, 'Chave de idempotência já usada com outros dados.');
    return previous.rows[0].response as T;
  }
  const response = await action();
  await client.query('INSERT INTO idempotency(owner_id,key,fingerprint,response,status) VALUES($1,$2,$3,$4,$5)', [request.ownerId,key,fingerprint,response,status]);
  return response;
}

export async function buildApp(options: AppOptions) {
  const { pool, origin, secureCookie, storageDir } = options;
  if (process.env.NODE_ENV === 'production' && (!secureCookie || !origin.startsWith('https://'))) throw new Error('Produção exige cookie seguro e origem HTTPS.');
  await mkdir(storageDir, { recursive: true });
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 1024 * 1024 });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  await app.register(multipart, { limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 8, parts: 9 } });
  app.decorateRequest('ownerId', ''); app.decorateRequest('sessionHash', ''); app.decorateRequest('csrfToken', ''); app.decorateRequest('email', '');
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) return reply.code(400).send({ message: error.issues[0]?.message ?? 'Dados inválidos.' });
    const code = error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : 500;
    if (code >= 500) app.log.error(error, 'Falha interna');
    return reply.code(code).send({ message: code >= 500 ? 'Não foi possível concluir a operação.' : error instanceof Error ? error.message : 'Operação inválida.' });
  });
  app.addHook('onRequest', async (request) => {
    const url = request.routeOptions.url;
    if (!url || !url.startsWith('/api/v1') || url === '/api/v1/health') return;
    const mutation = !['GET','HEAD','OPTIONS'].includes(request.method);
    if (mutation && request.headers.origin !== origin) throw new HttpError(403, 'Origem não permitida.');
    if (url === '/api/v1/sessao' && request.method === 'POST') return;
    const token = request.cookies.meus15_session;
    if (!token) throw new HttpError(401, 'Entre para continuar.');
    const sessionHash = hash(token);
    const session = await pool.query('SELECT s.owner_id,s.csrf_token,u.email FROM sessions s JOIN users u ON u.id=s.owner_id WHERE s.token_hash=$1 AND s.expires_at>now() AND s.revoked_at IS NULL', [sessionHash]);
    if (!session.rowCount) throw new HttpError(401, 'Sessão expirada. Entre novamente.');
    request.ownerId = session.rows[0].owner_id; request.sessionHash = sessionHash; request.csrfToken = session.rows[0].csrf_token; request.email = session.rows[0].email;
    if (mutation) {
      const csrf = request.headers['x-csrf-token'];
      if (typeof csrf !== 'string' || Buffer.byteLength(csrf) !== Buffer.byteLength(request.csrfToken) || !timingSafeEqual(Buffer.from(csrf),Buffer.from(request.csrfToken))) throw new HttpError(403, 'Token de segurança inválido. Atualize a página.');
    }
  });
  app.get('/api/v1/health', async () => { await pool.query('SELECT 1'); return { status: 'ok' }; });
  app.post('/api/v1/sessao', { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } }, async (request, reply) => {
    const input = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), password: z.string().min(1).max(256) }).parse(request.body);
    const user = (await pool.query('SELECT id,email,password_hash FROM users WHERE email=$1', [input.email])).rows[0];
    if (!user || !await argon2.verify(user.password_hash, input.password)) throw new HttpError(401, 'E-mail ou senha inválidos.');
    const token = randomBytes(32).toString('base64url'); const csrfToken = randomBytes(32).toString('base64url');
    await pool.query('INSERT INTO sessions(token_hash,owner_id,csrf_token,expires_at) VALUES($1,$2,$3,now()+interval \'7 days\')', [hash(token),user.id,csrfToken]);
    reply.setCookie('meus15_session', token, { httpOnly: true, secure: secureCookie, sameSite: 'strict', path: '/', maxAge: 7*86400 });
    return { email: user.email, csrfToken };
  });
  app.get('/api/v1/sessao', async request => ({ email: request.email, csrfToken: request.csrfToken }));
  app.delete('/api/v1/sessao', async (request, reply) => {
    await pool.query('UPDATE sessions SET revoked_at=now() WHERE token_hash=$1 AND owner_id=$2', [request.sessionHash,request.ownerId]);
    reply.clearCookie('meus15_session', { path: '/', httpOnly: true, secure: secureCookie, sameSite: 'strict' }); return reply.code(204).send();
  });

  for (const [route, table, schema] of [['festa','party',domain.partyInputSchema],['preferencias','preferences',domain.preferencesInputSchema]] as const) {
    app.get(`/api/v1/${route}`, async request => {
      const data = (await pool.query(`SELECT data FROM ${table} WHERE owner_id=$1`, [request.ownerId])).rows[0]?.data;
      if (route === 'preferencias') {
        const usage = await pool.query('SELECT COALESCE(sum(size+preview_size),0)::bigint AS bytes FROM attachments WHERE owner_id=$1', [request.ownerId]);
        return { ...data, storageBytes: Number(usage.rows[0].bytes) };
      }
      return data;
    });
    app.put(`/api/v1/${route}`, async request => {
      const data = schema.parse(request.body);
      await pool.query(`UPDATE ${table} SET data=$2 WHERE owner_id=$1`, [request.ownerId,data]); return data;
    });
  }
  for (const [route, table, schema, link] of [['categorias','categories',domain.categoryInputSchema,'categoryId'],['fornecedores','suppliers',domain.supplierInputSchema,'supplierId']] as const) {
    app.get(`/api/v1/${route}`, async request => (await pool.query(`SELECT id,data FROM ${table} WHERE owner_id=$1 ORDER BY lower(data->>'name'),id`, [request.ownerId])).rows.map(r=>({ ...r.data,id:r.id })));
    app.post(`/api/v1/${route}`, async (request, reply) => {
      const data = schema.parse(request.body); const id = randomUUID();
      await pool.query(`INSERT INTO ${table}(id,owner_id,data) VALUES($1,$2,$3)`, [id,request.ownerId,data]); return reply.code(201).send({ ...data,id });
    });
    app.patch(`/api/v1/${route}/:id`, async request => transaction(pool, async client => {
      const id = idParam(request);
      const current = (await client.query(`SELECT data FROM ${table} WHERE owner_id=$1 AND id=$2 FOR UPDATE`, [request.ownerId,id])).rows[0];
      if (!current) throw new HttpError(404,'Cadastro não encontrado.');
      const data = schema.parse({ ...current.data,...z.record(z.string(),z.unknown()).parse(request.body) });
      await client.query(`UPDATE ${table} SET data=$3 WHERE owner_id=$1 AND id=$2`, [request.ownerId,id,data]); return { ...data,id };
    }));
    app.delete(`/api/v1/${route}/:id`, async (request, reply) => {
      await transaction(pool, async client => {
        const id = idParam(request);
        const deleted = await client.query(`DELETE FROM ${table} WHERE owner_id=$1 AND id=$2`, [request.ownerId,id]);
        if (!deleted.rowCount) throw new HttpError(404,'Cadastro não encontrado.');
        await client.query(`UPDATE items SET data=jsonb_set(data,'{${link}}','null'::jsonb),updated_at=now() WHERE owner_id=$1 AND data->>$2=$3`, [request.ownerId,link,id]);
      }); return reply.code(204).send();
    });
  }
  async function validateLinks(client: Pool | PoolClient, ownerId: string, item: Item) {
    for (const [table,id] of [['categories',item.categoryId],['suppliers',item.supplierId]] as const) {
      if (id && !(await client.query(`SELECT 1 FROM ${table} WHERE owner_id=$1 AND id=$2 FOR KEY SHARE`, [ownerId,uuid.parse(id)])).rowCount) throw new HttpError(400,'Categoria ou fornecedor inválido.');
    }
  }
  app.get('/api/v1/itens', async request => {
    const items = (await pool.query('SELECT data FROM items WHERE owner_id=$1 ORDER BY updated_at DESC,id', [request.ownerId])).rows.map(r=>r.data as Item);
    const filters = z.object({ categoryId:z.string().optional(),supplierId:z.string().optional(),q:z.string().max(200).optional() }).parse(request.query);
    return items.filter(item => (!filters.categoryId || (filters.categoryId === 'none' ? !item.categoryId : item.categoryId === filters.categoryId)) && (!filters.supplierId || item.supplierId === filters.supplierId) && (!filters.q || item.name.toLocaleLowerCase('pt-BR').includes(filters.q.toLocaleLowerCase('pt-BR'))));
  });
  app.get('/api/v1/itens/:id', async request => ownedItem(pool,request.ownerId,idParam(request)));
  app.post('/api/v1/itens', async (request,reply) => {
    const item = await transaction(pool, client=>idempotent(client,request,request.body,async()=> {
      const created = financial(()=>domain.createItem(domain.itemInputSchema.parse(request.body)));
      await validateLinks(client,request.ownerId,created);
      await client.query('INSERT INTO items(id,owner_id,data) VALUES($1,$2,$3)', [created.id,request.ownerId,created]); return created;
    },201));
    return reply.code(201).send(item);
  });
  app.patch('/api/v1/itens/:id', async request => transaction(pool, async client => {
    const old = await ownedItem(client,request.ownerId,idParam(request),true);
    const shape=domain.itemInputSchema.shape;
    const schema=z.object({type:shape.type,name:shape.name,description:shape.description,notes:shape.notes,categoryId:shape.categoryId,supplierId:shape.supplierId,quantity:shape.quantity,unitAmount:shape.unitAmount,contractedOn:shape.contractedOn,deliveryOn:shape.deliveryOn}).strict();
    const current=Object.fromEntries(Object.keys(schema.shape).map(key=>[key,old[key as keyof Item]]));
    const fields=schema.parse({...current,...z.record(z.string(),z.unknown()).parse(request.body)});
    if ((fields.quantity!==undefined && fields.quantity!==old.quantity) || (fields.unitAmount!==undefined && fields.unitAmount!==old.unitAmount)) throw new HttpError(400,'O valor original é preservado. Use ajustes para renegociar o contrato.');
    const item:Item={...old,...fields};
    await validateLinks(client,request.ownerId,item);
    await client.query('UPDATE items SET data=$3,updated_at=now() WHERE owner_id=$1 AND id=$2', [request.ownerId,item.id,item]); return item;
  }));

  async function mutate(request: FastifyRequest, operation: (item: Item) => Item, payment = false) {
    return transaction(pool, client => idempotent(client,request,request.body ?? null,async()=> {
      let itemId = idParam(request);
      if (payment) {
        const found = await client.query("SELECT id FROM items WHERE owner_id=$1 AND data->'payments' @> $2::jsonb", [request.ownerId,JSON.stringify([{id:itemId}])]);
        if (!found.rowCount) throw new HttpError(404,'Pagamento não encontrado.'); itemId = found.rows[0].id;
      }
      const current = await ownedItem(client,request.ownerId,itemId,true);
      const next = financial(()=>operation(current));
      await client.query('UPDATE items SET data=$3,updated_at=now() WHERE owner_id=$1 AND id=$2', [request.ownerId,itemId,next]); return next;
    }));
  }
  app.put('/api/v1/itens/:id/parcelas', async request => mutate(request,item=>domain.setSchedule(item,domain.scheduleInputSchema.parse(request.body).installments)));
  app.delete('/api/v1/itens/:id/parcelas/:parcelaId/vencimento', async request => mutate(request,item=>domain.removeDueDate(item,idParam(request,'parcelaId'))));
  app.post('/api/v1/itens/:id/pagamentos', async request => mutate(request,item=>domain.recordPayment(item,domain.paymentInputSchema.parse(request.body))));
  app.patch('/api/v1/pagamentos/:id', async request => mutate(request,item=>domain.correctPayment(item,idParam(request),domain.paymentInputSchema.parse(request.body)),true));
  app.delete('/api/v1/pagamentos/:id', async request => mutate(request,item=>domain.deletePayment(item,idParam(request)),true));
  app.post('/api/v1/itens/:id/ajustes/previa', async request => {
    const item = await ownedItem(pool,request.ownerId,idParam(request));
    return financial(()=>domain.previewAdjustment(item,domain.adjustmentInputSchema.parse(request.body)));
  });
  app.post('/api/v1/itens/:id/ajustes', async request => mutate(request,item=>domain.applyAdjustment(item,domain.adjustmentInputSchema.parse(request.body))));
  app.post('/api/v1/itens/:id/cancelamento', async request => mutate(request,item=>domain.cancelItem(item,z.object({date:z.string(),reason:z.string().min(1).max(2000)}).parse(request.body))));
  app.post('/api/v1/itens/:id/devolucoes', async request => mutate(request,item=>domain.addRefund(item,z.object({amount:z.number().int().positive(),date:z.string(),reason:z.string().min(1).max(2000)}).parse(request.body))));
  async function dashboardData(request: FastifyRequest) {
    const items = (await pool.query('SELECT data FROM items WHERE owner_id=$1', [request.ownerId])).rows.map(r=>r.data as Item);
    const preferences = (await pool.query('SELECT data FROM preferences WHERE owner_id=$1', [request.ownerId])).rows[0].data;
    const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const categories = (await pool.query('SELECT id,data FROM categories WHERE owner_id=$1',[request.ownerId])).rows.map(row=>({id:row.id,...row.data}));
    const suppliers = (await pool.query('SELECT id,data FROM suppliers WHERE owner_id=$1',[request.ownerId])).rows.map(row=>({id:row.id,...row.data}));
    return domain.dashboard(items,categories,suppliers,today,preferences.noticeDays);
  }
  app.get('/api/v1/dashboard', dashboardData);
  app.get('/api/v1/avisos', async request => (await dashboardData(request)).commitments.upcoming.filter(row=>['overdue','today','soon'].includes(row.status)));
  await registerAttachments(app, options);
  return app;
}
