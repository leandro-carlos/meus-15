import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import { Pool } from 'pg';
import { config } from './config.js';
import { buildApp } from './app.js';

const settings=config();
const pool=new Pool({connectionString:settings.databaseUrl});
const app=await buildApp({...settings,pool,logger:true});
const webRoot=fileURLToPath(new URL('../../web/dist/',import.meta.url));
if (process.env.NODE_ENV==='production' && existsSync(webRoot)) {
  await app.register(fastifyStatic,{root:webRoot});
  app.setNotFoundHandler((request,reply)=>request.url.startsWith('/api/')?reply.code(404).send({message:'Rota não encontrada.'}):reply.sendFile('index.html'));
}
app.addHook('onClose',async()=>pool.end());
for (const signal of ['SIGINT','SIGTERM'] as const) process.on(signal,()=>{void app.close();});
await app.listen({port:Number(process.env.PORT??3001),host:process.env.HOST??'127.0.0.1'});
