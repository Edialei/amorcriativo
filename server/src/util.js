export class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

export const soDigitos = (v) => String(v ?? '').replace(/\D/g, '');
export const texto = (v, max = 500) => String(v ?? '').trim().slice(0, max);
export const dinheiro = (v) => Math.round((Number(v) || 0) * 100) / 100;

export function numeroPositivo(v, campo) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new ErroHttp(400, `${campo} inválido.`);
  return dinheiro(n);
}

export function inteiroId(v, campo = 'Código') {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ErroHttp(400, `${campo} inválido.`);
  return n;
}

export function dataValida(v, campo = 'Data') {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) {
    throw new ErroHttp(400, `${campo} inválida.`);
  }
  return v;
}

export function horaValida(v) {
  if (v === undefined || v === null || v === '') return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new ErroHttp(400, 'Horário inválido.');
  return v;
}

export function mesValido(v) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v ?? '')) return null;
  return v;
}

export const FORMAS = ['pix', 'dinheiro', 'credito', 'debito', 'outro'];
export const STATUS = ['recebido', 'em_producao', 'pronto', 'saiu_entrega', 'entregue', 'cancelado'];

export function formaValida(v) {
  if (!FORMAS.includes(v)) throw new ErroHttp(400, 'Forma de pagamento inválida.');
  return v;
}

// Primeiro e último dia de um mês 'AAAA-MM'
export function limitesDoMes(mes) {
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, '0')}` };
}
