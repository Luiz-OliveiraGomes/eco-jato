import { catalogo } from './catalogo';
import type { Peca, Valor } from './tipos';

export type TabelaPrecos = { origem: 'gestao' | 'exemplo'; precos: Record<string, number> };

const chaveDePreco = (p: Peca) =>
  [p.tipo, ...catalogo[p.tipo].grupos.filter((g) => g.chave !== 'tecido').map((g) => p.opcoes[g.chave])].join(':');

/** Só soma quando toda peça tem preço aprovado. Total parcial engana. */
export function estimar(pecas: Peca[], tabela: TabelaPrecos | null): Valor {
  if (!tabela || !pecas.length) return { tipo: 'sob_consulta' };
  let centavos = 0;
  for (const p of pecas) {
    const preco = tabela.precos[chaveDePreco(p)];
    if (preco === undefined || p.sinais.length) return { tipo: 'sob_consulta' };
    centavos += preco * p.quantidade;
  }
  return { tipo: 'definido', centavos, origem: tabela.origem };
}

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

/** FICTÍCIO: só aparece quando ligado no painel de demonstração. */
export const tabelaDeExemplo: TabelaPrecos = {
  origem: 'exemplo',
  precos: {
    'sofa:2:fixo': 11100, 'sofa:3:fixo': 12200, 'sofa:4:fixo': 13300,
    'sofa:2:retratil': 14400, 'sofa:3:retratil': 15500, 'sofa:4:retratil': 16600,
    'poltrona:fixa': 4400, 'poltrona:reclinavel': 5500,
    'colchao:solteiro:1': 6600, 'colchao:casal:1': 7700, 'colchao:queen:1': 8800, 'colchao:king:1': 9900,
  },
};
