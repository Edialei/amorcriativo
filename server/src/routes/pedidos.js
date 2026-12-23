import { Router } from 'express';
import { q, transacao } from '../db.js';
import { exigirPerfil } from '../auth.js';
import {
  ErroHttp, STATUS, dataValida, dinheiro, formaValida, horaValida, inteiroId, numeroPositivo, texto,
} from '../util.js';
import { buscarPedido, listarPedidos } from '../pedidos-consulta.js';
import { salvarCliente } from './clientes.js';

export const rotaPedidos = Router();

const GESTAO = ['administrador', 'vendedor'];

// Quem pode levar o pedido para cada status
const STATUS_POR_PERFIL = {
  administrador: STATUS,
  producao: ['em_producao', 'pronto'],
  entregador: ['saiu_entrega', 'entregue'],
};

function lerEntrega(e = {}) {
  return {
    destinatario: texto(e.destinatario, 120),
    endereco: texto(e.endereco, 200),
    endereco_numero: texto(e.endereco_numero, 20),
    complemento: texto(e.complemento, 100),
    bairro: texto(e.bairro, 80),
    cidade: texto(e.cidade, 80),
    referencia: texto(e.referencia, 200),
    data_entrega: dataValida(e.data_entrega, 'Data da entrega'),
    hora_entrega: horaValida(e.hora_entrega),
  };
}

async function lerItens(exec, itens) {
  if (!Array.isArray(itens) || itens.length === 0) throw new ErroHttp(400, 'Adicione pelo menos um produto ao pedido.');
  if (itens.length > 50) throw new ErroHttp(400, 'Pedido com itens demais.');
  const ids = itens.map((i) => inteiroId(i.produto_id, 'Produto'));
  const { rows } = await exec.query('select id, nome, preco from produtos where id = any($1)', [ids]);
  const porId = new Map(rows.map((p) => [p.id, p]));
  return itens.map((i) => {
    const produto = porId.get(Number(i.produto_id));
    if (!produto) throw new ErroHttp(400, 'Produto não encontrado.');
    const quantidade = Number(i.quantidade);
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 999) throw new ErroHttp(400, 'Quantidade inválida.');
    const preco = i.preco_unitario === undefined || i.preco_unitario === '' ? produto.preco : numeroPositivo(i.preco_unitario, 'Valor unitário');
    return { produto_id: produto.id, nome: produto.nome, preco_unitario: preco, quantidade };
  });
}

function calcularTotais(itens, body) {
  const subtotal = dinheiro(itens.reduce((s, i) => s + i.preco_unitario * i.quantidade, 0));
  const desconto = numeroPositivo(body.desconto ?? 0, 'Desconto');
  const taxa = numeroPositivo(body.taxa_entrega ?? 0, 'Taxa de entrega');
  if (desconto > subtotal) throw new ErroHttp(400, 'O desconto não pode ser maior que o valor dos produtos.');
  return { subtotal, desconto, taxa_entrega: taxa, total: dinheiro(subtotal - desconto + taxa) };
}

async function gravarItens(c, pedidoId, itens) {
  for (const i of itens) {
    await c.query(
      'insert into itens_pedido (pedido_id, produto_id, nome, preco_unitario, quantidade) values ($1, $2, $3, $4, $5)',
      [pedidoId, i.produto_id, i.nome, i.preco_unitario, i.quantidade],
    );
  }
}

rotaPedidos.get('/', exigirPerfil('administrador', 'vendedor', 'producao'), async (req, res) => {
  res.json(await listarPedidos(req.query, req.usuario));
});

rotaPedidos.get('/:id', exigirPerfil('administrador', 'vendedor', 'producao'), async (req, res) => {
  const pedido = await buscarPedido(inteiroId(req.params.id), req.usuario);
  if (!pedido) throw new ErroHttp(404, 'Pedido não encontrado.');
  if (GESTAO.includes(req.usuario.perfil)) {
    const { rows } = await q('select id, valor, forma, pago_em from pagamentos where pedido_id = $1 order by pago_em', [pedido.id]);
    pedido.pagamentos = rows;
  }
  res.json(pedido);
});

rotaPedidos.post('/', exigirPerfil(...GESTAO), async (req, res) => {
  const body = req.body ?? {};
  const forma = formaValida(body.forma_pagamento ?? 'pix');
  const situacao = body.situacao_pagamento ?? 'pendente';
  if (!['pago', 'parcial', 'pendente'].includes(situacao)) throw new ErroHttp(400, 'Situação do pagamento inválida.');

  const id = await transacao(async (c) => {
    const entrega = lerEntrega(body.entrega);
    const itens = await lerItens(c, body.itens);
    const totais = calcularTotais(itens, body);
    const clienteId = await salvarCliente(c, body.cliente, body.cliente?.id ? inteiroId(body.cliente.id, 'Cliente') : null, { mesclar: true });

    const { rows } = await c.query(
      `insert into pedidos (cliente_id, vendedor_id, data_entrega, hora_entrega, destinatario, endereco, endereco_numero,
         complemento, bairro, cidade, referencia, subtotal, desconto, taxa_entrega, total,
         mensagem_cartao, personalizacao, observacoes, forma_pagamento)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) returning id`,
      [clienteId, req.usuario.id, entrega.data_entrega, entrega.hora_entrega, entrega.destinatario, entrega.endereco,
        entrega.endereco_numero, entrega.complemento, entrega.bairro, entrega.cidade, entrega.referencia,
        totais.subtotal, totais.desconto, totais.taxa_entrega, totais.total,
        texto(body.mensagem_cartao, 1000), texto(body.personalizacao, 1000), texto(body.observacoes, 1000), forma],
    );
    const pedidoId = rows[0].id;
    await gravarItens(c, pedidoId, itens);

    let valorPago = 0;
    if (situacao === 'pago') valorPago = totais.total;
    if (situacao === 'parcial') {
      valorPago = numeroPositivo(body.valor_pago, 'Valor pago');
      if (valorPago <= 0 || valorPago >= totais.total) {
        throw new ErroHttp(400, 'No pagamento parcial, informe um valor maior que zero e menor que o total.');
      }
    }
    if (valorPago > 0) {
      await c.query('insert into pagamentos (pedido_id, valor, forma, usuario_id) values ($1, $2, $3, $4)', [pedidoId, valorPago, forma, req.usuario.id]);
    }
    return pedidoId;
  });

  res.status(201).json(await buscarPedido(id, req.usuario));
});

rotaPedidos.put('/:id', exigirPerfil(...GESTAO), async (req, res) => {
  const id = inteiroId(req.params.id);
  const body = req.body ?? {};
  await transacao(async (c) => {
    const { rows: atual } = await c.query('select status, cliente_id from pedidos where id = $1 for update', [id]);
    if (!atual[0]) throw new ErroHttp(404, 'Pedido não encontrado.');
    if (['entregue', 'cancelado'].includes(atual[0].status)) {
      throw new ErroHttp(409, 'Pedido entregue ou cancelado não pode ser alterado.');
    }
    const entrega = lerEntrega(body.entrega);
    const itens = await lerItens(c, body.itens);
    const totais = calcularTotais(itens, body);
    const forma = formaValida(body.forma_pagamento ?? 'pix');
    const { rows: pg } = await c.query('select coalesce(sum(valor), 0) as pago from pagamentos where pedido_id = $1', [id]);
    if (totais.total < pg[0].pago) {
      throw new ErroHttp(409, 'O novo total é menor que o valor já pago. Ajuste os pagamentos antes.');
    }
    const clienteId = body.cliente ? await salvarCliente(c, body.cliente, atual[0].cliente_id, { mesclar: true }) : atual[0].cliente_id;

    await c.query(
      `update pedidos set cliente_id = $1, data_entrega = $2, hora_entrega = $3, destinatario = $4, endereco = $5,
         endereco_numero = $6, complemento = $7, bairro = $8, cidade = $9, referencia = $10, subtotal = $11,
         desconto = $12, taxa_entrega = $13, total = $14, mensagem_cartao = $15, personalizacao = $16,
         observacoes = $17, forma_pagamento = $18 where id = $19`,
      [clienteId, entrega.data_entrega, entrega.hora_entrega, entrega.destinatario, entrega.endereco, entrega.endereco_numero,
        entrega.complemento, entrega.bairro, entrega.cidade, entrega.referencia, totais.subtotal, totais.desconto,
        totais.taxa_entrega, totais.total, texto(body.mensagem_cartao, 1000), texto(body.personalizacao, 1000),
        texto(body.observacoes, 1000), forma, id],
    );
    await c.query('delete from itens_pedido where pedido_id = $1', [id]);
    await gravarItens(c, id, itens);
  });
  res.json(await buscarPedido(id, req.usuario));
});

rotaPedidos.patch('/:id/status', async (req, res) => {
  const id = inteiroId(req.params.id);
  const novo = req.body?.status;
  const perfil = req.usuario.perfil;
  const permitidos = STATUS_POR_PERFIL[perfil] ?? [];
  if (!STATUS.includes(novo)) throw new ErroHttp(400, 'Status inválido.');
  if (!permitidos.includes(novo)) throw new ErroHttp(403, 'Você não tem permissão para mudar para este status.');

  await transacao(async (c) => {
    const { rows } = await c.query('select status, entregador_id from pedidos where id = $1 for update', [id]);
    const pedido = rows[0];
    if (!pedido) throw new ErroHttp(404, 'Pedido não encontrado.');
    if (perfil !== 'administrador') {
      if (['entregue', 'cancelado'].includes(pedido.status)) throw new ErroHttp(409, 'Este pedido já foi finalizado.');
      if (perfil === 'entregador' && pedido.entregador_id && pedido.entregador_id !== req.usuario.id) {
        throw new ErroHttp(403, 'Esta entrega é de outro entregador.');
      }
    }
    // o entregador que sai com o pedido passa a ser o responsável
    const assumir = perfil === 'entregador' && !pedido.entregador_id;
    await c.query(
      `update pedidos set status = $1::text,
         entregue_em = case when $1::text = 'entregue' then now() else null end,
         entregador_id = case when $3::boolean then $4::int else entregador_id end
       where id = $2`,
      [novo, id, assumir, req.usuario.id],
    );
  });
  res.json(await buscarPedido(id, req.usuario));
});

rotaPedidos.patch('/:id/entregador', exigirPerfil(...GESTAO), async (req, res) => {
  const id = inteiroId(req.params.id);
  let entregadorId = null;
  if (req.body?.entregador_id) {
    entregadorId = inteiroId(req.body.entregador_id, 'Entregador');
    const { rows } = await q(`select 1 from usuarios where id = $1 and perfil = 'entregador' and ativo`, [entregadorId]);
    if (!rows[0]) throw new ErroHttp(400, 'Entregador não encontrado.');
  }
  const { rowCount } = await q('update pedidos set entregador_id = $1 where id = $2', [entregadorId, id]);
  if (!rowCount) throw new ErroHttp(404, 'Pedido não encontrado.');
  res.json(await buscarPedido(id, req.usuario));
});

rotaPedidos.post('/:id/pagamentos', exigirPerfil(...GESTAO), async (req, res) => {
  const id = inteiroId(req.params.id);
  await transacao(async (c) => {
    const { rows } = await c.query(
      `select p.total, p.status, coalesce((select sum(valor) from pagamentos where pedido_id = p.id), 0) as pago
       from pedidos p where p.id = $1 for update`,
      [id],
    );
    const pedido = rows[0];
    if (!pedido) throw new ErroHttp(404, 'Pedido não encontrado.');
    if (pedido.status === 'cancelado') throw new ErroHttp(409, 'Pedido cancelado não recebe pagamento.');
    const valor = numeroPositivo(req.body?.valor, 'Valor');
    const falta = dinheiro(pedido.total - pedido.pago);
    if (valor <= 0) throw new ErroHttp(400, 'Informe um valor maior que zero.');
    if (valor > falta) throw new ErroHttp(400, `O valor passa do que falta receber (${falta.toFixed(2).replace('.', ',')}).`);
    await c.query('insert into pagamentos (pedido_id, valor, forma, usuario_id) values ($1, $2, $3, $4)', [id, valor, formaValida(req.body?.forma), req.usuario.id]);
  });
  const pedido = await buscarPedido(id, req.usuario);
  const { rows } = await q('select id, valor, forma, pago_em from pagamentos where pedido_id = $1 order by pago_em', [id]);
  res.status(201).json({ ...pedido, pagamentos: rows });
});

rotaPedidos.delete('/:id/pagamentos/:pagamentoId', exigirPerfil('administrador'), async (req, res) => {
  await q('delete from pagamentos where id = $1 and pedido_id = $2', [inteiroId(req.params.pagamentoId), inteiroId(req.params.id)]);
  res.json({ ok: true });
});
