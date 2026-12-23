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
  const [pedidosHoje, entregasHoje, pendentes, avisos] = await Promise.all([
    listarPedidos({ venda: resumo.hoje, ordem: 'recentes' }, req.usuario),
    listarPedidos({ data: resumo.hoje }, req.usuario),
    listarPedidos({ pendente: '1', ordem: 'recentes', limite: 10 }, req.usuario),
    proximasDatas(7),
  ]);
  res.json({
    resumo,
    pedidosHoje: pedidosHoje.filter((p) => p.status !== 'cancelado'),
    entregasHoje: entregasHoje.filter((p) => p.status !== 'cancelado'),
    pendentes,
    avisos,
  });
});
