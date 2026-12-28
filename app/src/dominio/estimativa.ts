import { catalogo } from './catalogo';
import type { Peca, Valor } from './tipos';

export const duracaoMinutos = (pecas: Peca[]) =>
  pecas.reduce((soma, p) => soma + catalogo[p.tipo].minutos * p.quantidade, 0);

export const formatarReais = (centavos: number) => {
  const inteiro = String(Math.floor(centavos / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `R$ ${inteiro},${String(centavos % 100).padStart(2, '0')}`;
};

export function lerReais(texto: string): number | null {
  const [inteiro = '', decimos = ''] = texto.replace(/[^\d,]/g, '').split(',');
  const centavos = Number(inteiro || '0') * 100 + Number(decimos.slice(0, 2).padEnd(2, '0'));
  return centavos > 0 ? centavos : null;
}

export const textoDoValor = (v: Valor) => (v.tipo === 'definido' ? formatarReais(v.centavos) : 'Sob consulta');
