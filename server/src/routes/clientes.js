import { Router } from 'express';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { ErroHttp, inteiroId, soDigitos, texto } from '../util.js';
import { listarPedidos } from '../pedidos-consulta.js';

export const rotaClientes = Router();
rotaClientes.use(exigirPerfil('administrador', 'vendedor'));

export function normalizarWhatsapp(v) {
  let d = soDigitos(v);
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  return d;
}

function lerCliente(d = {}) {
  const nome = texto(d.nome, 120);
  const whatsapp = normalizarWhatsapp(d.whatsapp);
  if (!nome) throw new ErroHttp(400, 'Informe o nome do cliente.');
  if (whatsapp.length < 10 || whatsapp.length > 11) {
    throw new ErroHttp(400, 'WhatsApp inválido. Informe o DDD e o número.');
  }
  return {
    nome,
    whatsapp,
    endereco: texto(d.endereco, 200),
    endereco_numero: texto(d.endereco_numero, 20),
    complemento: texto(d.complemento, 100),
    bairro: texto(d.bairro, 80),
    cidade: texto(d.cidade, 80) || 'Recife',
    referencia: texto(d.referencia, 200),
    observacoes: d.observacoes === undefined ? undefined : texto(d.observacoes, 1000),
  };
}

// Grava o cliente e devolve o id. Sem id, procura pelo WhatsApp (cria ou atualiza).
// Com mesclar, campos de endereço vazios não apagam o que já existe.
export async function salvarCliente(exec, dados, id = null, { mesclar = false } = {}) {
  const c = lerCliente(dados);
  const manter = (campo) => (mesclar ? `coalesce(nullif(excluded.${campo}, ''), clientes.${campo})` : `excluded.${campo}`);
  const obs = c.observacoes ?? '';

  if (id) {
    const campos = mesclar
      ? `endereco = coalesce(nullif($4, ''), endereco), endereco_numero = coalesce(nullif($5, ''), endereco_numero),
         complemento = coalesce(nullif($6, ''), complemento), bairro = coalesce(nullif($7, ''), bairro),
         cidade = $8, referencia = coalesce(nullif($9, ''), referencia)`
      : `endereco = $4, endereco_numero = $5, complemento = $6, bairro = $7, cidade = $8, referencia = $9`;
    const { rows } = await exec.query(
      `update clientes set nome = $1, whatsapp = $2, observacoes = coalesce($3, observacoes), ${campos}
       where id = $10 returning id`,
      [c.nome, c.whatsapp, c.observacoes ?? null, c.endereco, c.endereco_numero, c.complemento, c.bairro, c.cidade, c.referencia, id],
    );
    if (!rows[0]) throw new ErroHttp(404, 'Cliente não encontrado.');
    return rows[0].id;
  }

  const { rows } = await exec.query(
    `insert into clientes (nome, whatsapp, endereco, endereco_numero, complemento, bairro, cidade, referencia, observacoes)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (whatsapp) do update set
       nome = excluded.nome,
       endereco = ${manter('endereco')}, endereco_numero = ${manter('endereco_numero')},
       complemento = ${manter('complemento')}, bairro = ${manter('bairro')},
       cidade = excluded.cidade, referencia = ${manter('referencia')}
     returning id`,
    [c.nome, c.whatsapp, c.endereco, c.endereco_numero, c.complemento, c.bairro, c.cidade, c.referencia, obs],
  );
  return rows[0].id;
}

const SELECT_CLIENTE = `
  select c.*,
    count(p.id) filter (where p.status <> 'cancelado') as total_pedidos,
    coalesce(sum(p.total) filter (where p.status <> 'cancelado'), 0) as total_comprado,
    max(p.data_venda) filter (where p.status <> 'cancelado') as ultimo_pedido
  from clientes c
  left join pedidos p on p.cliente_id = c.id
`;

rotaClientes.get('/', async (req, res) => {
  const busca = texto(req.query.q, 80);
  const params = [];
  let where = '';
  if (busca) {
    params.push(`%${busca}%`);
    const partes = ['c.nome ilike $1', 'c.bairro ilike $1'];
    const digitos = soDigitos(busca);
    if (digitos.length >= 3) {
      params.push(`%${digitos}%`);
      partes.push('c.whatsapp like $2');
    }
    where = `where ${partes.join(' or ')}`;
  }
  const { rows } = await q(`${SELECT_CLIENTE} ${where} group by c.id order by c.nome limit 300`, params);
  res.json(rows);
});

rotaClientes.get('/:id', async (req, res) => {
  const id = inteiroId(req.params.id);
  const { rows } = await q(`${SELECT_CLIENTE} where c.id = $1 group by c.id`, [id]);
  if (!rows[0]) throw new ErroHttp(404, 'Cliente não encontrado.');
  const pedidos = await listarPedidos({ cliente_id: id, ordem: 'recentes', limite: 500 }, req.usuario);
  const datas = (await q('select * from datas_clientes where cliente_id = $1 order by mes, dia', [id])).rows;
  const ultimo = pedidos.find((p) => p.status !== 'cancelado') ?? null;
  res.json({ ...rows[0], pedidos, datas, ultimo });
});

rotaClientes.post('/', async (req, res) => {
  const id = await salvarCliente({ query: q }, req.body);
  const { rows } = await q(`${SELECT_CLIENTE} where c.id = $1 group by c.id`, [id]);
  res.status(201).json(rows[0]);
});

rotaClientes.put('/:id', async (req, res) => {
  const id = await salvarCliente({ query: q }, req.body, inteiroId(req.params.id));
  const { rows } = await q(`${SELECT_CLIENTE} where c.id = $1 group by c.id`, [id]);
  res.json(rows[0]);
});

rotaClientes.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  try {
    const { rowCount } = await q('delete from clientes where id = $1', [inteiroId(req.params.id)]);
    if (!rowCount) throw new ErroHttp(404, 'Cliente não encontrado.');
  } catch (erro) {
    if (erro.code === '23503') throw new ErroHttp(409, 'Este cliente tem pedidos e não pode ser excluído.');
    throw erro;
  }
  res.json({ ok: true });
});

rotaClientes.post('/:id/datas', async (req, res) => {
  const id = inteiroId(req.params.id);
  const dia = Number(req.body?.dia);
  const mes = Number(req.body?.mes);
  if (!Number.isInteger(dia) || !Number.isInteger(mes) || dia < 1 || dia > 31 || mes < 1 || mes > 12) {
    throw new ErroHttp(400, 'Data inválida.');
  }
  const descricao = texto(req.body?.descricao, 60) || 'Aniversário';
  const { rows } = await q(
    `insert into datas_clientes (cliente_id, descricao, dia, mes) values ($1, $2, $3, $4)
     on conflict do nothing returning *`,
    [id, descricao, dia, mes],
  );
  res.status(201).json(rows[0] ?? null);
});

rotaClientes.delete('/:id/datas/:dataId', async (req, res) => {
  await q('delete from datas_clientes where id = $1 and cliente_id = $2', [
    inteiroId(req.params.dataId),
    inteiroId(req.params.id),
  ]);
  res.json({ ok: true });
});
