import { Router } from 'express';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { soDigitos, texto } from '../util.js';
import { listarPedidos } from '../pedidos-consulta.js';

export const rotaBusca = Router();
rotaBusca.use(exigirPerfil('administrador', 'vendedor'));

// Busca geral: cliente, telefone, número do pedido, produto, bairro ou data
rotaBusca.get('/', async (req, res) => {
  const termo = texto(req.query.q, 80);
  if (termo.length < 2) return res.json({ clientes: [], pedidos: [] });

  const params = [`%${termo}%`];
  const partes = ['nome ilike $1', 'bairro ilike $1'];
  const digitos = soDigitos(termo);
  if (digitos.length >= 4) {
    params.push(`%${digitos}%`);
    partes.push('whatsapp like $2');
  }
  const [clientes, pedidos] = await Promise.all([
    q(`select id, nome, whatsapp, bairro from clientes where ${partes.join(' or ')} order by nome limit 20`, params),
    listarPedidos({ q: termo, ordem: 'recentes', limite: 60 }, req.usuario),
  ]);
  res.json({ clientes: clientes.rows, pedidos });
});
