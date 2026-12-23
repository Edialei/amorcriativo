import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { q } from '../db.js';
import { exigirPerfil } from '../auth.js';
import { ErroHttp, inteiroId, numeroPositivo, texto } from '../util.js';

export const rotaProdutos = Router();
export const rotaCategorias = Router();
export const rotaFotos = Router();

const LEITURA = ['administrador', 'vendedor', 'producao'];
const EXTENSOES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

// Fotos ficam na tabela `fotos` (o disco de hospedagens como o Render é apagado a cada deploy)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, arquivo, cb) => {
    if (EXTENSOES[arquivo.mimetype]) cb(null, true);
    else cb(new ErroHttp(400, 'Envie uma foto JPG, PNG ou WebP.'));
  },
});

const SELECT = `
  select p.*, c.nome as categoria_nome
  from produtos p left join categorias c on c.id = p.categoria_id
`;

function lerProduto(b = {}) {
  const nome = texto(b.nome, 120);
  if (!nome) throw new ErroHttp(400, 'Informe o nome do produto.');
  return {
    nome,
    descricao: texto(b.descricao, 1000),
    preco: numeroPositivo(b.preco, 'Preço'),
    categoria_id: b.categoria_id ? inteiroId(b.categoria_id, 'Categoria') : null,
    disponivel: b.disponivel !== false,
  };
}

rotaProdutos.get('/', exigirPerfil(...LEITURA), async (req, res) => {
  const so = req.query.disponiveis === '1' ? 'where p.disponivel' : '';
  const { rows } = await q(`${SELECT} ${so} order by c.nome nulls last, p.nome`);
  res.json(rows);
});

rotaProdutos.post('/', exigirPerfil('administrador'), async (req, res) => {
  const p = lerProduto(req.body);
  const { rows } = await q(
    'insert into produtos (nome, descricao, preco, categoria_id, disponivel) values ($1, $2, $3, $4, $5) returning id',
    [p.nome, p.descricao, p.preco, p.categoria_id, p.disponivel],
  );
  res.status(201).json((await q(`${SELECT} where p.id = $1`, [rows[0].id])).rows[0]);
});

rotaProdutos.put('/:id', exigirPerfil('administrador'), async (req, res) => {
  const id = inteiroId(req.params.id);
  const p = lerProduto(req.body);
  const { rowCount } = await q(
    'update produtos set nome = $1, descricao = $2, preco = $3, categoria_id = $4, disponivel = $5 where id = $6',
    [p.nome, p.descricao, p.preco, p.categoria_id, p.disponivel, id],
  );
  if (!rowCount) throw new ErroHttp(404, 'Produto não encontrado.');
  res.json((await q(`${SELECT} where p.id = $1`, [id])).rows[0]);
});

rotaProdutos.post('/:id/foto', exigirPerfil('administrador'), upload.single('foto'), async (req, res) => {
  const id = inteiroId(req.params.id);
  if (!req.file) throw new ErroHttp(400, 'Escolha uma foto.');
  const { rows } = await q('select foto from produtos where id = $1', [id]);
  if (!rows[0]) throw new ErroHttp(404, 'Produto não encontrado.');
  const nome = `${crypto.randomUUID()}${EXTENSOES[req.file.mimetype]}`;
  await q('insert into fotos (nome, tipo, dados) values ($1, $2, $3)', [nome, req.file.mimetype, req.file.buffer]);
  await q('update produtos set foto = $1 where id = $2', [nome, id]);
  if (rows[0].foto) await q('delete from fotos where nome = $1', [rows[0].foto]);
  res.json((await q(`${SELECT} where p.id = $1`, [id])).rows[0]);
});

rotaProdutos.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  const id = inteiroId(req.params.id);
  const { rows } = await q('delete from produtos where id = $1 returning foto', [id]);
  if (!rows[0]) throw new ErroHttp(404, 'Produto não encontrado.');
  if (rows[0].foto) await q('delete from fotos where nome = $1', [rows[0].foto]);
  res.json({ ok: true });
});

rotaCategorias.get('/', exigirPerfil(...LEITURA), async (_req, res) => {
  res.json((await q('select * from categorias order by nome')).rows);
});

rotaCategorias.post('/', exigirPerfil('administrador'), async (req, res) => {
  const nome = texto(req.body?.nome, 80);
  if (!nome) throw new ErroHttp(400, 'Informe o nome da categoria.');
  const { rows } = await q('insert into categorias (nome) values ($1) returning *', [nome]);
  res.status(201).json(rows[0]);
});

rotaCategorias.delete('/:id', exigirPerfil('administrador'), async (req, res) => {
  await q('delete from categorias where id = $1', [inteiroId(req.params.id)]);
  res.json({ ok: true });
});

// Entrega a foto do banco. O nome é um UUID, então o navegador pode guardar por muito tempo.
rotaFotos.get('/:nome', async (req, res) => {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(req.params.nome)) throw new ErroHttp(404, 'Foto não encontrada.');
  const { rows } = await q('select tipo, dados from fotos where nome = $1', [req.params.nome]);
  if (!rows[0]) throw new ErroHttp(404, 'Foto não encontrada.');
  res.set({ 'Content-Type': rows[0].tipo, 'Cache-Control': 'public, max-age=31536000, immutable' });
  res.send(rows[0].dados);
});
