import { Router } from 'express';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { texto } from '../util.js';

export const rotaConfiguracoes = Router();

const CHAVES = ['msg_confirmado', 'msg_saiu', 'msg_entregue'];

rotaConfiguracoes.get('/', exigirPerfil('administrador', 'vendedor'), async (_req, res) => {
  const { rows } = await q('select chave, valor from configuracoes where chave = any($1)', [CHAVES]);
  res.json(Object.fromEntries(rows.map((r) => [r.chave, r.valor])));
});

rotaConfiguracoes.put('/', exigirPerfil('administrador'), async (req, res) => {
  for (const chave of CHAVES) {
    if (req.body?.[chave] === undefined) continue;
    const valor = texto(req.body[chave], 1000);
    if (!valor) continue;
    await q(
      `insert into configuracoes (chave, valor) values ($1, $2)
       on conflict (chave) do update set valor = excluded.valor`,
      [chave, valor],
    );
  }
  const { rows } = await q('select chave, valor from configuracoes where chave = any($1)', [CHAVES]);
  res.json(Object.fromEntries(rows.map((r) => [r.chave, r.valor])));
});
