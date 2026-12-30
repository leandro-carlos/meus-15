import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import argon2 from 'argon2';
import { Pool } from 'pg';
import { z } from 'zod';
import { config } from '../config.js';

export async function createOwner(pool: Pool, email: string, password: string) {
  const normalized = z.email().parse(email.trim().toLowerCase());
  z.string().min(12).max(256).parse(password);
  const hash = await argon2.hash(password, { type: argon2.argon2id });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(150016)');
    if ((await client.query('SELECT 1 FROM users')).rowCount) throw new Error('O proprietário já existe; não há cadastro público ou redefinição automática.');
    const id = randomUUID();
    await client.query('INSERT INTO users(id,email,password_hash) VALUES($1,$2,$3)', [id, normalized, hash]);
    await client.query('INSERT INTO party(owner_id) VALUES($1)', [id]);
    await client.query('INSERT INTO preferences(owner_id) VALUES($1)', [id]);
    const names = ['Alimentação','Decoração','Entretenimento','Vestuário','Beleza','Audiovisual','Espaço','Papelaria'];
    for (const name of names) await client.query('INSERT INTO categories(id,owner_id,data) VALUES($1,$2,$3)', [randomUUID(), id, { name }]);
    await client.query('COMMIT');
    return id;
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { email: { type: 'string' }, password: { type: 'string' } } });
  const email = values.email ?? process.env.OWNER_EMAIL;
  const password = values.password ?? process.env.OWNER_PASSWORD;
  if (!email || !password) throw new Error('Informe OWNER_EMAIL e OWNER_PASSWORD (mínimo 12 caracteres), ou --email e --password.');
  const pool = new Pool({ connectionString: config().databaseUrl });
  try { await createOwner(pool, email, password); console.log('Proprietário criado.'); } finally { await pool.end(); }
}
