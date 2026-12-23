import { Router } from 'express';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { ErroHttp, dataValida, inteiroId, limitesDoMes, mesValido, texto } from '../util.js';

export const rotaCalendario = Router();
rotaCalendario.use(exigirPerfil('administrador', 'vendedor'));

const MS_DIA = 24 * 60 * 60 * 1000;

// Próximas datas (aniversários de clientes e datas comemorativas) nos próximos `dias` dias
export async function proximasDatas(dias = 30) {
  const hoje = (await q('select current_date::text as hoje')).rows[0].hoje;
  const base = Date.parse(`${hoje}T00:00:00Z`);
  const ano = Number(hoje.slice(0, 4));

  const proxima = (mes, dia) => {
    let d = Date.UTC(ano, mes - 1, dia);
    if (d < base) d = Date.UTC(ano + 1, mes - 1, dia);
    return d;
  };
  const formatar = (ms) => new Date(ms).toISOString().slice(0, 10);

  const { rows: datas } = await q(
    `select d.id, d.descricao, d.dia, d.mes, c.id as cliente_id, c.nome as cliente_nome, c.whatsapp
     from datas_clientes d join clientes c on c.id = d.cliente_id`,
  );
  const { rows: eventos } = await q('select * from eventos_calendario');

  const lista = [];
  for (const d of datas) {
    const quando = proxima(d.mes, d.dia);
    lista.push({
      origem: 'cliente', titulo: d.descricao, cliente_id: d.cliente_id, cliente_nome: d.cliente_nome,
      whatsapp: d.whatsapp, data: formatar(quando), dias: Math.round((quando - base) / MS_DIA),
    });
  }
  for (const e of eventos) {
    const [, m, d] = e.data.split('-').map(Number);
    const quando = e.recorrente ? proxima(m, d) : Date.parse(`${e.data}T00:00:00Z`);
    if (quando < base) continue;
    lista.push({
      origem: 'evento', titulo: e.titulo, tipo: e.tipo, data: formatar(quando), dias: Math.round((quando - base) / MS_DIA),
    });
  }
  return lista.filter((i) => i.dias <= dias).sort((a, b) => a.dias - b.dias || a.titulo.localeCompare(b.titulo));
}

rotaCalendario.get('/proximas', async (req, res) => {
  const dias = Math.min(Math.max(Number(req.query.dias) || 30, 1), 365);
  res.json(await proximasDatas(dias));
});

rotaCalendario.get('/', async (req, res) => {
  const mes = mesValido(req.query.mes) ?? (await q(`select to_char(current_date, 'YYYY-MM') as mes`)).rows[0].mes;
  const { de, ate } = limitesDoMes(mes);
  const numeroMes = Number(mes.slice(5));

  const [entregas, vendas, aniversarios, eventos] = await Promise.all([
    q(
      `select p.data_entrega as data, p.id, p.numero, p.status, to_char(p.hora_entrega, 'HH24:MI') as hora,
          c.nome as cliente, p.bairro,
          (select string_agg(i.nome, ', ' order by i.id) from itens_pedido i where i.pedido_id = p.id) as produtos
       from pedidos p join clientes c on c.id = p.cliente_id
       where p.status <> 'cancelado' and p.data_entrega between $1 and $2
       order by p.data_entrega, p.hora_entrega nulls last`,
      [de, ate],
    ),
    q(
      `select data_venda as data, count(*) as pedidos from pedidos
       where status <> 'cancelado' and data_venda between $1 and $2 group by data_venda`,
      [de, ate],
    ),
    q(
      `select d.id, d.descricao, d.dia, c.id as cliente_id, c.nome as cliente
       from datas_clientes d join clientes c on c.id = d.cliente_id where d.mes = $1 order by d.dia`,
      [numeroMes],
    ),
    q(
      `select * from eventos_calendario
       where (recorrente and extract(month from data) = $3) or (data between $1 and $2) order by data`,
      [de, ate, numeroMes],
    ),
  ]);

  const dias = {};
  const dia = (data) => (dias[data] ??= { entregas: [], vendas: 0, datas: [], eventos: [] });

  for (const e of entregas.rows) {
    const { data, ...resto } = e;
    dia(data).entregas.push({ ...resto, numero_fmt: String(e.numero).padStart(4, '0') });
  }
  for (const v of vendas.rows) dia(v.data).vendas = v.pedidos;
  for (const a of aniversarios.rows) {
    dia(`${mes}-${String(a.dia).padStart(2, '0')}`).datas.push({ id: a.id, descricao: a.descricao, cliente_id: a.cliente_id, cliente: a.cliente });
  }
  for (const ev of eventos.rows) {
    const data = ev.recorrente ? `${mes}-${ev.data.slice(8)}` : ev.data;
    dia(data).eventos.push({ id: ev.id, titulo: ev.titulo, tipo: ev.tipo, recorrente: ev.recorrente });
  }
  res.json({ mes, dias });
});

rotaCalendario.get('/eventos', async (_req, res) => {
  res.json((await q('select * from eventos_calendario order by data')).rows);
});

rotaCalendario.post('/eventos', exigirPerfil('administrador'), async (req, res) => {
  const titulo = texto(req.body?.titulo, 100);
  if (!titulo) throw new ErroHttp(400, 'Informe o nome do evento.');
  const tipo = ['comemorativa', 'campanha'].includes(req.body?.tipo) ? req.body.tipo : 'comemorativa';
  const { rows } = await q(
    'insert into eventos_calendario (titulo, data, tipo, recorrente) values ($1, $2, $3, $4) returning *',
    [titulo, dataValida(req.body?.data), tipo, req.body?.recorrente === true],
  );
  res.status(201).json(rows[0]);
});

rotaCalendario.delete('/eventos/:id', exigirPerfil('administrador'), async (req, res) => {
  await q('delete from eventos_calendario where id = $1', [inteiroId(req.params.id)]);
  res.json({ ok: true });
});
