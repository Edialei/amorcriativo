// Formatação de dinheiro, datas e telefones no padrão brasileiro

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const brl = (n) => moeda.format(Number(n) || 0);

const dois = (n) => String(n).padStart(2, '0');

export function dataISO(d = new Date()) {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

export const hoje = () => dataISO();

export function somarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  return dataISO(new Date(a, m - 1, d + dias));
}

export function dataBR(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function diaMesBR(iso) {
  return dataBR(iso).slice(0, 5);
}

export function dataHoraBR(valor) {
  if (!valor) return '';
  const d = new Date(valor);
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export function diaDaSemana(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return SEMANA[new Date(a, m - 1, d).getDay()];
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function nomeDoMes(mes) {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} de ${a}`;
}

export function somarMeses(mes, n) {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}`;
}

export const mesAtual = () => hoje().slice(0, 7);

export function telefone(digitos) {
  const d = String(digitos ?? '').replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitos ?? '';
}

export const primeiroNome = (nome) => String(nome ?? '').trim().split(/\s+/)[0] ?? '';

export function linkWhatsapp(whatsapp, mensagem) {
  const d = String(whatsapp ?? '').replace(/\D/g, '');
  const completo = d.startsWith('55') && d.length >= 12 ? d : `55${d}`;
  return `https://wa.me/${completo}?text=${encodeURIComponent(mensagem)}`;
}

export const rotuloForma = {
  pix: 'Pix', dinheiro: 'Dinheiro', credito: 'Cartão de crédito', debito: 'Cartão de débito', outro: 'Outro',
};

export const rotuloSituacao = { pago: 'Pago', parcial: 'Parcialmente pago', pendente: 'Pendente' };

// Valor digitado ("1.250,50" ou "1250.5") para número
export function lerValor(texto) {
  if (typeof texto === 'number') return texto;
  const limpo = String(texto ?? '').trim();
  if (!limpo) return 0;
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? n : 0;
}

export const valorParaCampo = (n) => (n === undefined || n === null || n === '' ? '' : String(Number(n).toFixed(2)).replace('.', ','));

export function baixarCSV(nomeArquivo, linhas) {
  const escapar = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const conteudo = '\ufeff' + linhas.map((l) => l.map(escapar).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);
}
