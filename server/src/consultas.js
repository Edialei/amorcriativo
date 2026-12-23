import { q } from './db.js';

// Todas as consultas contam pedidos não cancelados pela data da venda

export async function resumoPeriodo(de, ate) {
  const { rows } = await q(
    `with base as (
       select p.id, p.total, coalesce(sum(g.valor), 0) as pago
       from pedidos p left join pagamentos g on g.pedido_id = p.id
       where p.status <> 'cancelado' and p.data_venda between $1 and $2
       group by p.id
     )
     select count(*) as pedidos,
       coalesce(sum(total), 0) as faturamento,
       coalesce(sum(least(pago, total)), 0) as recebido,
       coalesce(sum(greatest(total - pago, 0)), 0) as pendente,
       coalesce(avg(total), 0) as valor_medio
     from base`,
    [de, ate],
  );
  const r = rows[0];
  const arred = (n) => Math.round(n * 100) / 100;
  return { ...r, faturamento: arred(r.faturamento), recebido: arred(r.recebido), pendente: arred(r.pendente), valor_medio: arred(r.valor_medio) };
}

export async function formasPeriodo(de, ate) {
  const { rows } = await q(
    `select g.forma, count(*) as pagamentos, sum(g.valor) as valor
     from pagamentos g join pedidos p on p.id = g.pedido_id
     where p.status <> 'cancelado' and p.data_venda between $1 and $2
     group by g.forma order by sum(g.valor) desc`,
    [de, ate],
  );
  return rows;
}

export async function produtosPeriodo(de, ate) {
  const { rows } = await q(
    `select i.nome, sum(i.quantidade) as quantidade, sum(i.quantidade * i.preco_unitario) as valor
     from itens_pedido i join pedidos p on p.id = i.pedido_id
     where p.status <> 'cancelado' and p.data_venda between $1 and $2
     group by i.nome order by sum(i.quantidade) desc, i.nome`,
    [de, ate],
  );
  return rows;
}

export async function clientesPeriodo(de, ate) {
  const { rows } = await q(
    `select c.id, c.nome, c.whatsapp, count(*) as pedidos, sum(p.total) as gasto
     from pedidos p join clientes c on c.id = p.cliente_id
     where p.status <> 'cancelado' and p.data_venda between $1 and $2
     group by c.id order by sum(p.total) desc, c.nome limit 100`,
    [de, ate],
  );
  return rows;
}

export async function serieDiaria(de, ate) {
  const { rows } = await q(
    `select data_venda as data, count(*) as pedidos, sum(total) as valor
     from pedidos where status <> 'cancelado' and data_venda between $1 and $2
     group by data_venda order by data_venda`,
    [de, ate],
  );
  return rows;
}

export async function serieSemanal() {
  const { rows } = await q(
    `select to_char(date_trunc('week', data_venda), 'YYYY-MM-DD') as inicio, count(*) as pedidos, sum(total) as valor
     from pedidos
     where status <> 'cancelado' and data_venda >= (date_trunc('week', current_date) - interval '7 weeks')::date
     group by 1 order by 1`,
  );
  return rows;
}

export async function serieMensal() {
  const { rows } = await q(
    `select to_char(data_venda, 'YYYY-MM') as mes, count(*) as pedidos, sum(total) as valor
     from pedidos
     where status <> 'cancelado' and data_venda >= (date_trunc('month', current_date) - interval '11 months')::date
     group by 1 order by 1`,
  );
  return rows;
}
