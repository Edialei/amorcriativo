import { Router } from 'express';
import { q } from '../db.js';
import { dataValida } from '../util.js';
import { listarPedidos } from '../pedidos-consulta.js';

export const rotaEntregas = Router();

// Lista de entregas: todos os perfis veem, mas o entregador só vê as suas
rotaEntregas.get('/', async (req, res) => {
  const filtros = { ...req.query };
  if (filtros.data) dataValida(filtros.data);
  if (!filtros.data && !filtros.de && !filtros.ate) {
    filtros.data = (await q('select current_date::text as hoje')).rows[0].hoje;
  }
  const lista = await listarPedidos(filtros, req.usuario);
  res.json(lista);
});

rotaEntregas.get('/bairros', async (_req, res) => {
  const { rows } = await q(`select distinct bairro from pedidos where bairro <> '' order by bairro`);
  res.json(rows.map((r) => r.bairro));
});
