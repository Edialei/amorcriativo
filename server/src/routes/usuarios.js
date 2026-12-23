import { Router } from 'express';
import { q } from '../db.js';
import { PERFIS, exigirPerfil, gerarHash, pinValido } from '../auth.js';
import { ErroHttp, inteiroId, texto } from '../util.js';

export const rotaUsuarios = Router();

const COLUNAS = 'id, nome, login, perfil, ativo, criado_em';

// Entregadores ativos, para escolher quem leva o pedido
rotaUsuarios.get('/entregadores', exigirPerfil('administrador', 'vendedor'), async (_req, res) => {
  const { rows } = await q(`select id, nome from usuarios where perfil = 'entregador' and ativo order by nome`);
  res.json(rows);
});

rotaUsuarios.use(exigirPerfil('administrador'));

rotaUsuarios.get('/', async (_req, res) => {
  res.json((await q(`select ${COLUNAS} from usuarios order by ativo desc, nome`)).rows);
});

function lerUsuario(b = {}, { novo }) {
  const nome = texto(b.nome, 80);
  const login = texto(b.login, 40).toLowerCase();
  if (!nome) throw new ErroHttp(400, 'Informe o nome.');
  if (novo && !/^[a-z0-9._-]{3,40}$/.test(login)) {
    throw new ErroHttp(400, 'O usuário deve ter de 3 a 40 letras minúsculas, números, ponto, traço ou sublinhado.');
  }
  if (!PERFIS.includes(b.perfil)) throw new ErroHttp(400, 'Perfil inválido.');
  if ((novo || b.pin) && !pinValido(b.pin)) throw new ErroHttp(400, 'O PIN deve ter de 4 a 6 números.');
  return { nome, login, perfil: b.perfil, pin: b.pin, ativo: b.ativo !== false };
}

rotaUsuarios.post('/', async (req, res) => {
  const u = lerUsuario(req.body, { novo: true });
  const { rows } = await q(
    `insert into usuarios (nome, login, pin_hash, perfil) values ($1, $2, $3, $4) returning ${COLUNAS}`,
    [u.nome, u.login, await gerarHash(u.pin), u.perfil],
  );
  res.status(201).json(rows[0]);
});

rotaUsuarios.put('/:id', async (req, res) => {
  const id = inteiroId(req.params.id);
  const u = lerUsuario(req.body, { novo: false });
  if (id === req.usuario.id && (!u.ativo || u.perfil !== 'administrador')) {
    throw new ErroHttp(400, 'Você não pode desativar nem rebaixar o seu próprio usuário.');
  }
  const { rows } = await q(
    `update usuarios set nome = $1, perfil = $2, ativo = $3,
       pin_hash = coalesce($4, pin_hash) where id = $5 returning ${COLUNAS}`,
    [u.nome, u.perfil, u.ativo, u.pin ? await gerarHash(u.pin) : null, id],
  );
  if (!rows[0]) throw new ErroHttp(404, 'Usuário não encontrado.');
  res.json(rows[0]);
});
