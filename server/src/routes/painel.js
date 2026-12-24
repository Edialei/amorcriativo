import { Router } from 'express';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { listarPedidos } from '../pedidos-consulta.js';
import { proximasDatas } from './calendario.js';

export const rotaPainel = Router();
rotaPainel.use(exigirPerfil('administrador', 'vendedor'));

rotaPainel.get('/', async (req, res) => {
  const { rows } = await q(
    `select current_date::text as hoje,
       (select coalesce(sum(total), 0) from pedidos where data_venda = current_date and status <> 'cancelado') as vendas_hoje,
       (select count(*) from pedidos where data_venda = current_date and status <> 'cancelado') as pedidos_hoje,
       (select coalesce(sum(total), 0) from pedidos
          where status <> 'cancelado' and data_venda >= date_trunc('month', current_date)::date) as vendas_mes,
       (select coalesce(sum(greatest(p.total - coalesce(g.pago, 0), 0)), 0)
          from pedidos p
          left join (select pedido_id, sum(valor) as pago from pagamentos group by pedido_id) g on g.pedido_id = p.id
          where p.status <> 'cancelado') as a_receber,
       (select count(*) from pedidos where data_entrega = current_date and status <> 'cancelado') as entregas_hoje,
       (select count(*) from pedidos where data_entrega = current_date and status = 'entregue') as entregues_hoje`,
  );
  const resumo = rows[0];
  // Vendas dos últimos 7 dias (o último é hoje), com zero nos dias sem venda.
  const { rows: ultimos7dias } = await q(
    `select dia::text as data, coalesce(sum(p.total), 0) as valor, count(p.id) as pedidos
     from (select current_date - 6 + i as dia from generate_series(0, 6) i) dias
     left join pedidos p on p.data_venda = dias.dia and p.status <> 'cancelado'
     group by dia order by dia`,
  );
  const [pedidosHoje, entregasHoje, pendentes, avisos] = await Promise.all([
    listarPedidos({ venda: resumo.hoje, ordem: 'recentes' }, req.usuario),
    listarPedidos({ data: resumo.hoje }, req.usuario),
    listarPedidos({ pendente: '1', ordem: 'recentes', limite: 10 }, req.usuario),
    proximasDatas(7),
  ]);
  res.json({
    resumo,
    ultimos7dias,
    pedidosHoje: pedidosHoje.filter((p) => p.status !== 'cancelado'),
    entregasHoje: entregasHoje.filter((p) => p.status !== 'cancelado'),
    pendentes,
    avisos,
  });
});
