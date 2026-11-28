// Aplica database/schema.sql usando as credenciais do backend/.env
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dir = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(dir, '..', '.env');

const env = { ...process.env };
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && env[m[1]] === undefined) env[m[1]] = m[2];
  }
}

const client = new pg.Client({
  host: env.DB_HOST,
  port: Number(env.DB_PORT ?? 5432),
  user: env.DB_USERNAME,
  password: env.DB_PASSWORD,
  database: env.DB_DATABASE,
});

try {
  await client.connect();
  await client.query(fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8'));
  console.log(`Banco "${env.DB_DATABASE}" atualizado.`);
} catch (err) {
  console.error('Falha ao aplicar o schema:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
