import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { q } from './db.js';
import { ErroHttp, texto } from './util.js';

export const PERFIS = ['administrador', 'vendedor', 'producao', 'entregador'];
const COOKIE = 'sessao';
const DURACAO_MS = 12 * 60 * 60 * 1000;

const MAX_ERROS = 5;
const BLOQUEIO_MS = 5 * 60 * 1000;
const tentativas = new Map();
// hash de um PIN qualquer, para o tempo de resposta não revelar se o usuário existe
const HASH_FALSO = bcrypt.hashSync('000000', 10);

export const pinValido = (pin) => /^\d{4,6}$/.test(String(pin ?? ''));
export const gerarHash = (pin) => bcrypt.hash(String(pin), 10);

export function limparTentativas() {
  tentativas.clear();
}

export async function entrar(req, res) {
  const login = texto(req.body?.login, 40).toLowerCase();
  const pin = String(req.body?.pin ?? '');
  const chave = `${login}|${req.ip}`;

  const registro = tentativas.get(chave);
  if (registro && registro.ate > Date.now()) {
    const minutos = Math.ceil((registro.ate - Date.now()) / 60000);
    throw new ErroHttp(429, `Muitas tentativas. Tente de novo em ${minutos} minuto(s).`);
  }

  const { rows } = await q('select * from usuarios where login = $1 and ativo', [login]);
  const usuario = rows[0];
  const confere = await bcrypt.compare(pin, usuario?.pin_hash ?? HASH_FALSO);

  if (!usuario || !confere) {
    const atual = tentativas.get(chave) ?? { erros: 0, ate: 0 };
    atual.erros += 1;
    if (atual.erros >= MAX_ERROS) {
      atual.ate = Date.now() + BLOQUEIO_MS;
      atual.erros = 0;
    }
    tentativas.set(chave, atual);
    throw new ErroHttp(401, 'Usuário ou PIN incorreto.');
  }

  tentativas.delete(chave);
  const token = jwt.sign({ id: usuario.id }, config.jwtSecret, { expiresIn: '12h' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSeguro,
    maxAge: DURACAO_MS,
  });
  res.json(dadosPublicos(usuario));
}

export function sair(_req, res) {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
}

export const dadosPublicos = (u) => ({ id: u.id, nome: u.nome, login: u.login, perfil: u.perfil });

export async function autenticar(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) throw new ErroHttp(401, 'Entre no sistema para continuar.');
  let id;
  try {
    id = jwt.verify(token, config.jwtSecret).id;
  } catch {
    throw new ErroHttp(401, 'Sua sessão expirou. Entre novamente.');
  }
  const { rows } = await q('select id, nome, login, perfil from usuarios where id = $1 and ativo', [id]);
  if (!rows[0]) throw new ErroHttp(401, 'Usuário inativo ou removido.');
  req.usuario = rows[0];
  next();
}

export const exigirPerfil = (...perfis) => (req, _res, next) => {
  if (!perfis.includes(req.usuario.perfil)) {
    throw new ErroHttp(403, 'Você não tem permissão para fazer isso.');
  }
  next();
};
