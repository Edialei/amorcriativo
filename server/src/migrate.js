import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { config, exigirConfig } from './config.js';
import { pool, q, transacao } from './db.js';
import { gerarHash, pinValido } from './auth.js';

const pastaSql = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sql');

export async function migrar({ silencioso = false } = {}) {
  const log = (...a) => !silencioso && console.log(...a);

  await q(`create table if not exists _migracoes (
    arquivo text primary key,
    aplicada_em timestamptz not null default now()
  )`);

  const arquivos = (await fs.readdir(pastaSql)).filter((f) => f.endsWith('.sql')).sort();
  const { rows } = await q('select arquivo from _migracoes');
  const aplicadas = new Set(rows.map((r) => r.arquivo));

  for (const arquivo of arquivos) {
    if (aplicadas.has(arquivo)) continue;
    const sql = await fs.readFile(path.join(pastaSql, arquivo), 'utf8');
    await transacao(async (c) => {
      await c.query(sql);
      await c.query('insert into _migracoes (arquivo) values ($1)', [arquivo]);
    });
    log(`Aplicada: ${arquivo}`);
  }

  const { rows: usuarios } = await q('select 1 from usuarios limit 1');
  if (usuarios.length === 0) {
    let pin = config.adminPin;
    let gerado = false;
    if (!pinValido(pin)) {
      pin = String(crypto.randomInt(100000, 1000000));
      gerado = true;
    }
    await q(
      `insert into usuarios (nome, login, pin_hash, perfil) values ('Administrador', 'admin', $1, 'administrador')`,
      [await gerarHash(pin)],
    );
    log(gerado
      ? `Administrador criado. Usuário: admin  PIN: ${pin}  (anote e troque em Configurações)`
      : 'Administrador criado. Usuário: admin, com o PIN definido em ADMIN_PIN no .env.');
  }
}

// Cria o banco de dados indicado em DATABASE_URL se ele ainda não existir
async function garantirBanco() {
  const url = new URL(config.databaseUrl);
  const nome = decodeURIComponent(url.pathname.slice(1));
  const admin = new pg.Client({ connectionString: Object.assign(new URL(config.databaseUrl), { pathname: '/postgres' }).toString() });
  await admin.connect();
  try {
    const { rows } = await admin.query('select 1 from pg_database where datname = $1', [nome]);
    if (rows.length === 0) {
      await admin.query(`create database "${nome.replace(/"/g, '""')}"`);
      console.log(`Banco "${nome}" criado.`);
    }
  } finally {
    await admin.end();
  }
}

const executadoDireto = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (executadoDireto) {
  try {
    exigirConfig();
    try {
      await garantirBanco();
    } catch (erro) {
      // Em bancos gerenciados (Neon) o banco já existe e o usuário não acessa o banco "postgres"
      console.warn(`Não foi possível conferir se o banco existe (${erro.message}). Seguindo com a migração.`);
    }
    await migrar();
    console.log('Banco de dados pronto.');
  } catch (erro) {
    console.error('Falha na migração:', erro.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
