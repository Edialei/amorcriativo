import pg from 'pg';
import { config } from './config.js';

// date vira texto 'AAAA-MM-DD'; numeric e bigint viram número
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => parseFloat(v));
pg.types.setTypeParser(20, (v) => parseInt(v, 10));

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  options: '-c timezone=America/Recife',
  max: 10,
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
