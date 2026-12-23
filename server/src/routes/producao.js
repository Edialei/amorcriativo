import { Router } from 'express';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { dataValida } from '../util.js';

export const rotaProducao = Router();
rotaProducao.use(exigirPerfil('administrador', 'vendedor', 'producao'));

// O que produzir para uma data de entrega, somando os itens dos pedidos não cancelados.
// "a_produzir" conta o que ainda não ficou pronto.
rotaProducao.get('/', async (req, res) => {
  const data = req.query.data
    ? dataValida(req.query.data)
    : (await q('select current_date::text as hoje')).rows[0].hoje;

  const { rows: produtos } = await q(
    `select i.nome,
        sum(i.quantidade) as total,
        sum(i.quantidade) filter (where p.status in ('recebido', 'em_producao')) as a_produzir,
        sum(i.quantidade) filter (where p.status in ('pronto', 'saiu_entrega', 'entregue')) as prontos
     from itens_pedido i join pedidos p on p.id = i.pedido_id
     where p.data_entrega = $1 and p.status <> 'cancelado'
     group by i.nome order by sum(i.quantidade) desc, i.nome`,
    [data],
  );

  const { rows: pedidos } = await q(
    `select p.id, p.numero, p.status, p.personalizacao, p.observacoes, p.mensagem_cartao,
        to_char(p.hora_entrega, 'HH24:MI') as hora_entrega,
        (select json_agg(json_build_object('nome', i.nome, 'quantidade', i.quantidade) order by i.id)
           from itens_pedido i where i.pedido_id = p.id) as itens
     from pedidos p
     where p.data_entrega = $1 and p.status <> 'cancelado'
     order by p.hora_entrega nulls last, p.numero`,
    [data],
  );

  res.json({
    data,
    produtos: produtos.map((p) => ({ ...p, a_produzir: p.a_produzir ?? 0, prontos: p.prontos ?? 0 })),
    pedidos: pedidos.map((p) => ({ ...p, numero_fmt: String(p.numero).padStart(4, '0') })),
  });
});
