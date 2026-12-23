import { q } from './db.js';

// Consulta base dos pedidos, já com cliente, total pago, quanto falta e itens
const SELECT_PEDIDO = `
  select p.*,
    c.nome as cliente_nome,
    c.whatsapp as cliente_whatsapp,
    ent.nome as entregador_nome,
    coalesce((select sum(g.valor) from pagamentos g where g.pedido_id = p.id), 0) as pago,
    coalesce((
      select json_agg(json_build_object(
        'id', i.id, 'produto_id', i.produto_id, 'nome', i.nome,
        'preco_unitario', i.preco_unitario, 'quantidade', i.quantidade) order by i.id)
      from itens_pedido i where i.pedido_id = p.id
    ), '[]'::json) as itens
  from pedidos p
  join clientes c on c.id = p.cliente_id
  left join usuarios ent on ent.id = p.entregador_id
`;

const CAMPOS_RESTRITOS = [
  'id', 'numero', 'numero_fmt', 'cliente_nome', 'destinatario', 'data_venda', 'data_entrega',
  'hora_entrega', 'endereco', 'endereco_numero', 'complemento', 'bairro', 'cidade', 'referencia',
  'personalizacao', 'observacoes', 'status', 'entregue_em', 'entregador_id', 'entregador_nome',
];

export const ocultaValores = (perfil) => perfil === 'producao' || perfil === 'entregador';

export function mapearPedido(r, perfil) {
  const total = r.total;
  const pago = r.pago;
  const falta = Math.max(0, Math.round((total - pago) * 100) / 100);
  const completo = {
    ...r,
    hora_entrega: r.hora_entrega ? r.hora_entrega.slice(0, 5) : null,
    numero_fmt: String(r.numero).padStart(4, '0'),
    falta,
    situacao_pagamento: pago >= total && total > 0 ? 'pago' : pago > 0 ? 'parcial' : total === 0 ? 'pago' : 'pendente',
  };
  if (!ocultaValores(perfil)) return completo;

  const restrito = {};
  for (const campo of CAMPOS_RESTRITOS) restrito[campo] = completo[campo];
  restrito.itens = completo.itens.map((i) => ({ id: i.id, produto_id: i.produto_id, nome: i.nome, quantidade: i.quantidade }));
  if (perfil === 'producao') restrito.mensagem_cartao = completo.mensagem_cartao;
  return restrito;
}

// Converte "10/08/2026" ou "10/08" em data AAAA-MM-DD (ano atual quando faltar)
export function dataDaBusca(termo, anoAtual) {
  const m = termo.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (m) {
    const [, d, mes, a] = m;
    return `${a ?? anoAtual}-${mes.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(termo)) return termo;
  return null;
}

export async function listarPedidos(filtros, usuario) {
  const where = [];
  const params = [];
  const add = (sql, valor) => {
    params.push(valor);
    where.push(sql.replace('?', `$${params.length}`));
  };

  if (usuario.perfil === 'entregador') {
    where.push(`p.status <> 'cancelado'`);
    add('(p.entregador_id = ? or p.entregador_id is null)', usuario.id);
  }

  if (filtros.data) add('p.data_entrega = ?', filtros.data);
  if (filtros.de) add('p.data_entrega >= ?', filtros.de);
  if (filtros.ate) add('p.data_entrega <= ?', filtros.ate);
  if (filtros.venda) add('p.data_venda = ?', filtros.venda);
  if (filtros.venda_de) add('p.data_venda >= ?', filtros.venda_de);
  if (filtros.venda_ate) add('p.data_venda <= ?', filtros.venda_ate);
  if (filtros.cliente_id) add('p.cliente_id = ?', Number(filtros.cliente_id));
  if (filtros.bairro) add('p.bairro ilike ?', `%${filtros.bairro}%`);
  if (filtros.status) {
    const lista = String(filtros.status).split(',').filter(Boolean);
    add('p.status = any(?)', lista);
  }
  if (filtros.pendente === '1') {
    where.push(`p.status <> 'cancelado'`);
    where.push('p.total > coalesce((select sum(g.valor) from pagamentos g where g.pedido_id = p.id), 0)');
  }

  const busca = String(filtros.q ?? '').trim();
  if (busca) {
    const like = `%${busca}%`;
    params.push(like);
    const iLike = `$${params.length}`;
    const partes = [
      `c.nome ilike ${iLike}`,
      `p.destinatario ilike ${iLike}`,
      `p.bairro ilike ${iLike}`,
      `exists (select 1 from itens_pedido i where i.pedido_id = p.id and i.nome ilike ${iLike})`,
    ];
    const digitos = busca.replace(/\D/g, '');
    if (digitos.length >= 4) {
      params.push(`%${digitos}%`);
      partes.push(`c.whatsapp like $${params.length}`);
    }
    if (/^#?\d{1,6}$/.test(busca)) {
      params.push(Number(busca.replace('#', '')));
      partes.push(`p.numero = $${params.length}`);
    }
    const data = dataDaBusca(busca, new Date().getFullYear());
    if (data && !Number.isNaN(Date.parse(data))) {
      params.push(data);
      partes.push(`p.data_entrega = $${params.length}`, `p.data_venda = $${params.length}`);
    }
    where.push(`(${partes.join(' or ')})`);
  }

  const ordem = filtros.ordem === 'recentes'
    ? 'p.numero desc'
    : 'p.data_entrega, p.hora_entrega nulls last, p.numero';
  const limite = Math.min(Number(filtros.limite) || 300, 500);

  const sql = `${SELECT_PEDIDO} ${where.length ? 'where ' + where.join(' and ') : ''} order by ${ordem} limit ${limite}`;
  const { rows } = await q(sql, params);
  return rows.map((r) => mapearPedido(r, usuario.perfil));
}

export async function buscarPedido(id, usuario, cliente = null) {
  const { rows } = await (cliente ?? { query: q }).query(`${SELECT_PEDIDO} where p.id = $1`, [id]);
  if (!rows[0]) return null;
  const r = rows[0];
  if (usuario.perfil === 'entregador' && (r.status === 'cancelado' || (r.entregador_id && r.entregador_id !== usuario.id))) {
    return null;
  }
  return mapearPedido(r, usuario.perfil);
}
