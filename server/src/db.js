import pg from 'pg';
import { config } from './config.js';

// date vira texto 'AAAA-MM-DD'; numeric e bigint viram número
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => parseFloat(v));
pg.types.setTypeParser(20, (v) => parseInt(v, 10));

// O pooler do Neon (host com "-pooler") recusa parâmetros de partida; nele vale o fuso gravado no banco pela migração 003.
const viaPooler = /-pooler[.-]/.test(config.databaseUrl ?? '');

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  options: viaPooler ? undefined : '-c timezone=America/Recife',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000, // o Neon gratuito pode levar alguns segundos para acordar
});

// Erro em conexão ociosa (por exemplo, o Neon suspendeu o banco) não pode derrubar o servidor
pool.on('error', (erro) => {
  console.error('Conexão com o banco encerrada:', erro.message);
});

export const q = (texto, params) => pool.query(texto, params);

export async function transacao(fn) {
  const cliente = await pool.connect();
  try {
    await cliente.query('begin');
    const resultado = await fn(cliente);
    await cliente.query('commit');
    return resultado;
  } catch (erro) {
    await cliente.query('rollback');
    throw erro;
  } finally {
    cliente.release();
  }
}
