import { Router } from 'express';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { ErroHttp, dataValida, limitesDoMes, mesValido } from '../util.js';
import {
  clientesPeriodo, formasPeriodo, produtosPeriodo, resumoPeriodo, serieDiaria, serieMensal, serieSemanal,
} from '../consultas.js';
import { listarPedidos } from '../pedidos-consulta.js';

export const rotaFinanceiro = Router();
export const rotaRelatorios = Router();
rotaFinanceiro.use(exigirPerfil('administrador'));
rotaRelatorios.use(exigirPerfil('administrador'));

rotaFinanceiro.get('/', async (req, res) => {
  const mes = mesValido(req.query.mes) ?? (await q(`select to_char(current_date, 'YYYY-MM') as mes`)).rows[0].mes;
  const { de, ate } = limitesDoMes(mes);
  const [resumo, porDia, porSemana, porMes, formas, produtos] = await Promise.all([
    resumoPeriodo(de, ate),
    serieDiaria(de, ate),
    serieSemanal(),
    serieMensal(),
    formasPeriodo(de, ate),
    produtosPeriodo(de, ate),
  ]);
  res.json({ mes, de, ate, resumo, porDia, porSemana, porMes, formas, produtos });
});

function periodo(req) {
  const de = dataValida(req.query.de, 'Data inicial');
  const ate = dataValida(req.query.ate, 'Data final');
  if (de > ate) throw new ErroHttp(400, 'A data inicial não pode ser depois da final.');
  return { de, ate };
}

rotaRelatorios.get('/vendas', async (req, res) => {
  const { de, ate } = periodo(req);
  const [resumo, formas, produtos, pedidos] = await Promise.all([
    resumoPeriodo(de, ate),
    formasPeriodo(de, ate),
    produtosPeriodo(de, ate),
    listarPedidos({ venda_de: de, venda_ate: ate, ordem: 'recentes', limite: 500 }, req.usuario),
  ]);
  res.json({ de, ate, resumo, formas, produtos, pedidos: pedidos.filter((p) => p.status !== 'cancelado') });
});

rotaRelatorios.get('/produtos', async (req, res) => {
  const { de, ate } = periodo(req);
  res.json({ de, ate, produtos: await produtosPeriodo(de, ate) });
});

rotaRelatorios.get('/clientes', async (req, res) => {
  const { de, ate } = periodo(req);
  res.json({ de, ate, clientes: await clientesPeriodo(de, ate) });
});
