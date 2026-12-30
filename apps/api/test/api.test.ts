import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { buildApp } from '../src/app.js';
import { migrate } from '../src/db/migrate.js';
import { createOwner } from '../src/cli/create-owner.js';

process.loadEnvFile('.env');
const origin = 'http://localhost:5173';
const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
let app: Awaited<ReturnType<typeof buildApp>>;
let cookie = '';
let csrf = '';
let storage = '';
const email = `api-${randomUUID()}@example.com`;
const headers = () => ({ cookie, origin, 'x-csrf-token': csrf, 'idempotency-key':randomUUID() });
const itemInput = { type: 'product', name: 'Lembranças', quantity: 3, unitAmount: 50000, mode: 'unscheduled' };

beforeAll(async () => {
  if (!new URL(pool.options.connectionString!).pathname.endsWith('_test')) throw new Error('Use only a dedicated _test database');
  await migrate(pool);
  storage = await mkdtemp(join(tmpdir(), 'meus15-api-'));
  await createOwner(pool, email, 'Senha-longa-teste-2026');
  app = await buildApp({ pool, origin, storageDir: storage, secureCookie: false });
});
afterAll(async () => {
  await app?.close();
  await pool.query('DELETE FROM users WHERE email=$1', [email]);
  await pool.end();
  if (storage) await rm(storage, { recursive: true, force: true });
});

describe('API with PostgreSQL', { concurrent: false }, () => {
  it('protects private routes and has no public registration', async () => {
    expect((await app.inject('/api/v1/itens')).statusCode).toBe(401);
    expect((await app.inject('/api/v1/anexos/00000000-0000-4000-8000-000000000000/conteudo')).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/api/v1/registro' })).statusCode).toBe(404);
  });
  it('validates login origin, authenticates and requires CSRF', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/v1/sessao', payload: { email, password: 'Senha-longa-teste-2026' } })).statusCode).toBe(403);
    const res = await app.inject({ method: 'POST', url: '/api/v1/sessao', headers: { origin }, payload: { email, password: 'Senha-longa-teste-2026' } });
    expect(res.statusCode).toBe(200);
    expect(res.headers['set-cookie']).toContain('HttpOnly');
    cookie = String(res.headers['set-cookie']).split(';')[0]!;
    csrf = res.json().csrfToken;
    expect((await app.inject({ method: 'PUT', url: '/api/v1/festa', headers: { cookie, origin }, payload: { name: 'Ana', date: '2027-07-17' } })).statusCode).toBe(403);
    expect((await app.inject({ method: 'PUT', url: '/api/v1/festa', headers: headers(), payload: { name: 'Ana', date: '2027-07-17' } })).statusCode).toBe(200);
  });
  it('normalizes login email before validation',async()=> {
    const result=await app.inject({method:'POST',url:'/api/v1/sessao',headers:{origin},payload:{email:` ${email.toUpperCase()} `,password:'Senha-longa-teste-2026'}});
    expect(result.statusCode).toBe(200);
    expect(result.json().email).toBe(email);
  });
  it('scopes every item and attachment target to its owner',async()=> {
    const foreignOwner=randomUUID();
    const foreignItem=randomUUID();
    await pool.query('INSERT INTO users(id,email,password_hash) SELECT $1,$2,password_hash FROM users WHERE email=$3',[foreignOwner,`foreign-${foreignOwner}@example.com`,email]);
    try {
      const own=(await app.inject({method:'POST',url:'/api/v1/itens',headers:headers(),payload:itemInput})).json();
      await pool.query('INSERT INTO items(id,owner_id,data) VALUES($1,$2,$3)',[foreignItem,foreignOwner,{...own,id:foreignItem}]);
      expect((await app.inject({url:`/api/v1/itens/${foreignItem}`,headers:headers()})).statusCode).toBe(404);
      expect((await app.inject({method:'PATCH',url:`/api/v1/itens/${foreignItem}`,headers:headers(),payload:{name:'Invasão'}})).statusCode).toBe(404);
      expect((await app.inject({method:'POST',url:`/api/v1/itens/${foreignItem}/pagamentos`,headers:headers(),payload:{amount:1,date:'2026-12-29'}})).statusCode).toBe(404);
      const attachmentId=randomUUID();
      await pool.query("INSERT INTO attachments(id,owner_id,item_id,target,target_id,kind,name,mime,size,storage_key) VALUES($1,$2,$3,'item',$3,'contrato','arquivo.pdf','application/pdf',1,$4)",[attachmentId,foreignOwner,foreignItem,randomUUID()]);
      expect((await app.inject({url:`/api/v1/anexos/${attachmentId}`,headers:headers()})).statusCode).toBe(404);
      expect((await app.inject({url:`/api/v1/anexos/${attachmentId}/conteudo`,headers:headers()})).statusCode).toBe(404);
      expect((await app.inject({method:'DELETE',url:`/api/v1/anexos/${attachmentId}`,headers:headers()})).statusCode).toBe(404);
    } finally {await pool.query('DELETE FROM users WHERE id=$1',[foreignOwner]);}
  });
  it('unlinks deleted categories and suppliers while retaining financial history',async()=> {
    const category=(await app.inject({method:'POST',url:'/api/v1/categorias',headers:headers(),payload:{name:'Temporária'}})).json();
    const supplier=(await app.inject({method:'POST',url:'/api/v1/fornecedores',headers:headers(),payload:{name:'Fornecedor'}})).json();
    const item=(await app.inject({method:'POST',url:'/api/v1/itens',headers:headers(),payload:{...itemInput,categoryId:category.id,supplierId:supplier.id}})).json();
    const paid=await app.inject({method:'POST',url:`/api/v1/itens/${item.id}/pagamentos`,headers:headers(),payload:{amount:100,date:'2026-12-29'}});
    expect(paid.statusCode).toBe(200);
    for (const [route,id] of [['categorias',category.id],['fornecedores',supplier.id]]) expect((await app.inject({method:'DELETE',url:`/api/v1/${route}/${id}`,headers:headers()})).statusCode).toBe(204);
    const after=(await app.inject({url:`/api/v1/itens/${item.id}`,headers:headers()})).json();
    expect(after.categoryId).toBeNull();expect(after.supplierId).toBeNull();expect(after.payments).toEqual(paid.json().payments);
    expect((await app.inject({url:'/api/v1/itens?categoryId=none',headers:headers()})).json().some((row:{id:string})=>row.id===item.id)).toBe(true);
  });
  it('rejects invalid amounts and makes concurrent payment retries idempotent', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/v1/itens', headers: headers(), payload: { ...itemInput, unitAmount: -1 } })).statusCode).toBe(400);
    const created = await app.inject({ method: 'POST', url: '/api/v1/itens', headers: headers(), payload: itemInput });
    expect(created.statusCode).toBe(201);
    const id = created.json().id;
    const key = randomUUID();
    const payment = { amount: 120000, date: '2026-12-29' };
    const requests = Array.from({ length: 2 }, () => app.inject({ method: 'POST', url: `/api/v1/itens/${id}/pagamentos`, headers: { ...headers(), 'idempotency-key': key }, payload: payment }));
    const results = await Promise.all(requests);
    expect(results.map(r => r.statusCode)).toEqual([200, 200]);
    expect(results[0]!.json().payments).toHaveLength(1);
    expect(results[1]!.json()).toEqual(results[0]!.json());
    expect((await app.inject({ method: 'POST', url: `/api/v1/itens/${id}/pagamentos`, headers: { ...headers(), 'idempotency-key': key }, payload: { ...payment, amount: 1 } })).statusCode).toBe(409);
    const before = (await app.inject({ url: `/api/v1/itens/${id}`, headers: headers() })).json();
    const failed = await app.inject({ method: 'POST', url: `/api/v1/itens/${id}/pagamentos`, headers: { ...headers(), 'idempotency-key': randomUUID() }, payload: { amount: 40000, date: '2026-12-29', excessConfirmed: true, excessReason: 'Extra', allocations: [{ installmentId: randomUUID(), amount: 40000 }] } });
    expect(failed.statusCode).toBe(400);
    expect((await app.inject({ url: `/api/v1/itens/${id}`, headers: headers() })).json()).toEqual(before);
    const paymentId = before.payments[0].id;
    const corrected = await app.inject({ method: 'PATCH', url: `/api/v1/pagamentos/${paymentId}`, headers: { ...headers(), 'idempotency-key': randomUUID() }, payload: { amount: 15000, date: '2026-12-29' } });
    expect(corrected.statusCode).toBe(200);
    expect(corrected.json().payments[0].history).toHaveLength(1);
    const deleted = await app.inject({ method: 'DELETE', url: `/api/v1/pagamentos/${paymentId}`, headers: { ...headers(), 'idempotency-key': randomUUID() } });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json().payments[0].deletedAt).toBeTruthy();
  });
  it('retries immediate-payment item creation as one complete aggregate',async()=> {
    const requestHeaders=headers();
    const payload={...itemInput,mode:'cash',payImmediately:true,paymentDate:'2026-12-29'};
    const results=await Promise.all(Array.from({length:2},()=>app.inject({method:'POST',url:'/api/v1/itens',headers:requestHeaders,payload})));
    expect(results.map(result=>result.statusCode)).toEqual([201,201]);
    expect(results[0]!.json()).toEqual(results[1]!.json());
    expect(results[0]!.json().payments).toHaveLength(1);
  });
  it('converts a genuine 14 MB HEIC receipt and preserves the original', async () => {
    const created = await app.inject({ method: 'POST', url: '/api/v1/itens', headers: headers(), payload: itemInput });
    const fixture = await readFile(new URL('./fixtures/sample.heic',import.meta.url));
    const heic = Buffer.concat([fixture,Buffer.alloc(14*1024*1024-fixture.length)]);
    const boundary='heic-test';
    const payload=Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="itemId"\r\n\r\n${created.json().id}\r\n--${boundary}\r\nContent-Disposition: form-data; name="kind"\r\n\r\ncomprovante_pagamento\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="foto.heic"\r\nContent-Type: image/heic\r\n\r\n`),heic,Buffer.from(`\r\n--${boundary}--\r\n`)]);
    const uploaded=await app.inject({method:'POST',url:'/api/v1/anexos',headers:{...headers(),'idempotency-key':randomUUID(),'content-type':`multipart/form-data; boundary=${boundary}`},payload});
    expect(uploaded.statusCode).toBe(201);
    const info=uploaded.json();
    expect(info.size).toBe(heic.length);
    expect(info.previewSize).toBeGreaterThan(0);
    const preview=await app.inject({url:`/api/v1/anexos/${info.id}/conteudo?preview=true`,headers:headers()});
    expect(preview.headers['content-type']).toBe('image/webp');
    expect(preview.rawPayload.subarray(8,12).toString()).toBe('WEBP');
    const original=await app.inject({url:`/api/v1/anexos/${info.id}/conteudo`,headers:headers()});
    expect(original.rawPayload).toEqual(heic);
  },30000);
  it('edits automatic/custom item metadata without rebuilding financial schedules or reopening cancellation', async () => {
    for (const schedule of [
      {mode:'automatic',installmentCount:3,firstDueDate:'2027-01-01'},
      {mode:'custom',customInstallments:[{amount:150000,dueDate:null}]},
    ]) {
      const created=await app.inject({method:'POST',url:'/api/v1/itens',headers:headers(),payload:{...itemInput,...schedule}});
      expect(created.statusCode).toBe(201);
      const before=created.json();
      const changed=await app.inject({method:'PATCH',url:`/api/v1/itens/${before.id}`,headers:headers(),payload:{name:'Nome corrigido'}});
      expect(changed.statusCode).toBe(200);
      expect(changed.json().installments).toEqual(before.installments);
      const cancelled=await app.inject({method:'POST',url:`/api/v1/itens/${before.id}/cancelamento`,headers:{...headers(),'idempotency-key':randomUUID()},payload:{date:'2026-12-29',reason:'Cancelado'}});
      expect(cancelled.statusCode).toBe(200);
      expect((await app.inject({method:'PATCH',url:`/api/v1/itens/${before.id}`,headers:headers(),payload:{quantity:4}})).statusCode).toBe(400);
      expect((await app.inject({url:`/api/v1/itens/${before.id}`,headers:headers()})).json().status).toBe('cancelled');
    }
  });
  it('preserves receipt originals even when mislabeled as reference and keeps them after payment deletion',async()=> {
    const item=(await app.inject({method:'POST',url:'/api/v1/itens',headers:headers(),payload:itemInput})).json();
    const paid=(await app.inject({method:'POST',url:`/api/v1/itens/${item.id}/pagamentos`,headers:headers(),payload:{amount:100,date:'2026-12-29'}})).json();
    const paymentId=paid.payments[0].id;
    const png=await sharp({create:{width:2,height:2,channels:3,background:'#aaccff'}}).png().toBuffer();
    const boundary='receipt-test';
    const fields={itemId:item.id,paymentId,kind:'reference'};
    const form=Buffer.concat([Buffer.from(Object.entries(fields).map(([key,value])=>`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`).join('')+`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="comprovante.png"\r\nContent-Type: image/png\r\n\r\n`),png,Buffer.from(`\r\n--${boundary}--\r\n`)]);
    const requestHeaders={...headers(),'content-type':`multipart/form-data; boundary=${boundary}`};
    const uploaded=await app.inject({method:'POST',url:'/api/v1/anexos',headers:requestHeaders,payload:form});
    expect(uploaded.statusCode).toBe(201);
    const info=uploaded.json();
    expect(info.mime).toBe('image/png');
    expect((await app.inject({method:'POST',url:'/api/v1/anexos',headers:requestHeaders,payload:form})).json().id).toBe(info.id);
    const fileUrl=`/api/v1/anexos/${info.id}/conteudo`;
    expect((await app.inject({url:fileUrl,headers:headers()})).rawPayload).toEqual(png);
    expect((await app.inject({method:'DELETE',url:`/api/v1/pagamentos/${paymentId}`,headers:headers()})).statusCode).toBe(200);
    expect((await app.inject({url:fileUrl,headers:headers()})).rawPayload).toEqual(png);
    const before=(await app.inject({url:'/api/v1/preferencias',headers:headers()})).json().storageBytes;
    expect((await app.inject({method:'DELETE',url:`/api/v1/anexos/${info.id}`,headers:headers()})).statusCode).toBe(204);
    expect((await app.inject({url:fileUrl,headers:headers()})).statusCode).toBe(404);
    expect((await app.inject({url:'/api/v1/preferencias',headers:headers()})).json().storageBytes).toBe(before);
  });
  it('keeps uploads private, rejects forged formats and revokes file access on logout', async () => {
    const created = await app.inject({ method: 'POST', url: '/api/v1/itens', headers: headers(), payload: itemInput });
    const itemId = created.json().id;
    const boundary = 'meus15-upload';
    const form = (bytes: string) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="itemId"\r\n\r\n${itemId}\r\n--${boundary}\r\nContent-Disposition: form-data; name="kind"\r\n\r\ncontrato\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="contrato.pdf"\r\nContent-Type: application/pdf\r\n\r\n${bytes}\r\n--${boundary}--\r\n`);
    const uploadHeaders = { ...headers(), 'content-type': `multipart/form-data; boundary=${boundary}`, 'idempotency-key': randomUUID() };
    expect((await app.inject({ method: 'POST', url: '/api/v1/anexos', headers: uploadHeaders, payload: form('not a PDF') })).statusCode).toBe(400);
    expect((await app.inject({ method: 'POST', url: '/api/v1/anexos', headers: { ...uploadHeaders, 'idempotency-key':randomUUID() }, payload: form('%PDF-1.4\n'+'x'.repeat(21*1024*1024)) })).statusCode).toBe(413);
    const uploaded = await app.inject({ method: 'POST', url: '/api/v1/anexos', headers: { ...uploadHeaders, 'idempotency-key': randomUUID() }, payload: form('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF') });
    expect(uploaded.statusCode).toBe(201);
    const url = `/api/v1/anexos/${uploaded.json().id}/conteudo`;
    expect((await app.inject({ url, headers: headers() })).headers['x-content-type-options']).toBe('nosniff');
    expect((await app.inject({ method: 'DELETE', url: '/api/v1/sessao', headers: headers() })).statusCode).toBe(204);
    expect((await app.inject({ url, headers: headers() })).statusCode).toBe(401);
  });
  it('rate limits repeated login attempts',async()=> {
    const results=[];
    for(let attempt=0;attempt<11;attempt++) results.push((await app.inject({method:'POST',url:'/api/v1/sessao',headers:{origin},payload:{email,password:'senha incorreta'}})).statusCode);
    expect(results).toContain(429);
  });
});
