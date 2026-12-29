import { cpfValido } from '@/parceiros/dominio/candidatura';

export type TipoDePix = 'cpf' | 'celular' | 'email' | 'aleatoria' | 'cnpj';
export type DadosDoPix = { tipo: TipoDePix; chave: string; titular: string; instituicao: string };
export const tiposDePix: { valor: TipoDePix; nome: string }[] = [
  { valor: 'cpf', nome: 'CPF' }, { valor: 'celular', nome: 'Celular' }, { valor: 'email', nome: 'E-mail' }, { valor: 'aleatoria', nome: 'Aleatória' }, { valor: 'cnpj', nome: 'CNPJ' },
];

function cnpjValido(v: string) {
  if (!/^\d{14}$/.test(v) || /^(\d)\1+$/.test(v)) return false;
  const digito = (n: number) => { const r = [...v.slice(0, n)].reduce((s, d, i) => s + Number(d) * (((n - 1 - i) % 8) + 2), 0) % 11; return r < 2 ? 0 : 11 - r; };
  return digito(12) === Number(v[12]) && digito(13) === Number(v[13]);
}
/** A chave como o banco espera. Nula: não é uma chave deste tipo. */
export function lerChavePix(tipo: TipoDePix, texto: string): string | null {
  const t = texto.trim(), n = t.replace(/\D/g, '');
  if (tipo === 'cpf') return cpfValido(n) ? n : null;
  if (tipo === 'cnpj') return cnpjValido(n) ? n : null;
  if (tipo === 'celular') { const c = n.length === 13 && n.startsWith('55') ? n.slice(2) : n; return /^[1-9]\d9\d{8}$/.test(c) ? `+55${c}` : null; }
  if (tipo === 'email') return t.length <= 77 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? t.toLowerCase() : null;
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(t) ? t.toLowerCase() : null;
}
/** O bastante para a pessoa reconhecer, sem mostrar a chave toda. */
export function esconderPix(tipo: TipoDePix, chave: string) {
  if (tipo === 'email') { const [nome, casa] = chave.split('@'); return `${nome.slice(0, 2)}***@${casa}`; }
  return `•••${chave.slice(-4)}`;
}
