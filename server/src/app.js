import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { autenticar, entrar, sair, dadosPublicos } from './auth.js';
import { ErroHttp } from './util.js';
import { rotaClientes } from './routes/clientes.js';
import { rotaPedidos } from './routes/pedidos.js';
import { rotaProdutos, rotaCategorias, rotaFotos } from './routes/produtos.js';
import { rotaUsuarios } from './routes/usuarios.js';
import { rotaEntregas } from './routes/entregas.js';
import { rotaProducao } from './routes/producao.js';
import { rotaFinanceiro, rotaRelatorios } from './routes/financeiro.js';
import { rotaCalendario } from './routes/calendario.js';
import { rotaPainel } from './routes/painel.js';
import { rotaBusca } from './routes/busca.js';
import { rotaConfiguracoes } from './routes/configuracoes.js';

export function criarApp() {
  const app = express();
  app.disable('x-powered-by');
  // Atrás do proxy do Render, TRUST_PROXY=1 faz o IP do cliente (e o bloqueio de PIN) funcionar por pessoa
  app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : 'loopback');

  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'same-origin',
    });
    next();
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/saude', (_req, res) => res.json({ ok: true }));
  api.post('/auth/entrar', entrar);
  api.post('/auth/sair', sair);
  api.use(autenticar);
  api.get('/auth/eu', (req, res) => res.json(dadosPublicos(req.usuario)));

  api.use('/painel', rotaPainel);
  api.use('/pedidos', rotaPedidos);
  api.use('/clientes', rotaClientes);
  api.use('/produtos', rotaProdutos);
  api.use('/categorias', rotaCategorias);
  api.use('/entregas', rotaEntregas);
  api.use('/producao', rotaProducao);
  api.use('/financeiro', rotaFinanceiro);
  api.use('/relatorios', rotaRelatorios);
  api.use('/calendario', rotaCalendario);
  api.use('/busca', rotaBusca);
  api.use('/usuarios', rotaUsuarios);
  api.use('/configuracoes', rotaConfiguracoes);
  api.use((_req, _res, next) => next(new ErroHttp(404, 'Rota não encontrada.')));
  app.use('/api', api);

  // Fotos dos produtos, guardadas no banco
  app.use('/uploads', rotaFotos);

  // Em produção o Node também entrega o site já compilado
  const index = path.join(config.web, 'index.html');
  if (fs.existsSync(index)) {
    app.use(express.static(config.web, { index: false }));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) res.sendFile(index);
      else next();
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((erro, _req, res, _next) => {
    if (erro instanceof ErroHttp) return res.status(erro.status).json({ erro: erro.message });
    if (erro.code === '23505') return res.status(409).json({ erro: 'Já existe um cadastro com esses dados (nome, WhatsApp ou usuário repetido).' });
    if (erro.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ erro: 'A foto é grande demais (máximo 5 MB).' });
    if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'Dados inválidos.' });
    console.error(erro);
    res.status(500).json({ erro: 'Algo deu errado no sistema. Tente de novo.' });
  });

  return app;
}
