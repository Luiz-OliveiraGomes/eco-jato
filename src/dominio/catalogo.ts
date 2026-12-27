import type { Peca, TipoPeca } from './tipos';

export type Opcao = { valor: string; nome: string };
export type Grupo = { chave: string; nome: string; opcoes: Opcao[] };
type ItemCatalogo = { nome: string; singular?: string; plural: string; minutos: number; grupos: Grupo[] };

const tecido: Grupo = {
  chave: 'tecido',
  nome: 'Revestimento',
  opcoes: [
    { valor: 'tecido', nome: 'Tecido' },
    { valor: 'couro', nome: 'Couro' },
    { valor: 'nao_sei', nome: 'Não sei' },
  ],
};

/** FICTÍCIO: as durações servem para montar a agenda de demonstração. */
export const catalogo: Record<TipoPeca, ItemCatalogo> = {
  sofa: {
    nome: 'Sofá', plural: 'sofás', minutos: 90,
    grupos: [
      {
        chave: 'lugares', nome: 'Lugares',
        opcoes: ['2', '3', '4', '5'].map((n) => ({ valor: n, nome: n === '5' ? '5 ou mais' : n })),
      },
      {
        chave: 'modelo', nome: 'Modelo',
        opcoes: [
          { valor: 'fixo', nome: 'Fixo' },
          { valor: 'retratil', nome: 'Retrátil' },
          { valor: 'canto', nome: 'De canto' },
        ],
      },
      tecido,
    ],
  },
  colchao: {
    nome: 'Colchão', plural: 'colchões', minutos: 60,
    grupos: [
      {
        chave: 'tamanho', nome: 'Tamanho',
        opcoes: [
          { valor: 'solteiro', nome: 'Solteiro' },
          { valor: 'casal', nome: 'Casal' },
          { valor: 'queen', nome: 'Queen' },
          { valor: 'king', nome: 'King' },
        ],
      },
      { chave: 'lados', nome: 'Lados', opcoes: [{ valor: '1', nome: 'Um lado' }, { valor: '2', nome: 'Dois lados' }] },
    ],
  },
  poltrona: {
    nome: 'Poltrona', plural: 'poltronas', minutos: 30,
    grupos: [
      {
        chave: 'modelo', nome: 'Modelo',
        opcoes: [{ valor: 'fixa', nome: 'Fixa' }, { valor: 'reclinavel', nome: 'Reclinável' }],
      },
      tecido,
    ],
  },
  tapete: {
    nome: 'Tapete', plural: 'tapetes', minutos: 40,
    grupos: [
      {
        chave: 'tamanho', nome: 'Tamanho',
        opcoes: [
          { valor: 'pequeno', nome: 'Até 2 m²' },
          { valor: 'medio', nome: 'De 2 a 5 m²' },
          { valor: 'grande', nome: 'Mais de 5 m²' },
        ],
      },
    ],
  },
  banco: {
    nome: 'Bancos de veículo', singular: 'conjunto de bancos', plural: 'conjuntos de bancos', minutos: 90,
    grupos: [
      {
        chave: 'parte', nome: 'Quais bancos',
        opcoes: [
          { valor: 'dianteiros', nome: 'Dianteiros' },
          { valor: 'traseiros', nome: 'Traseiros' },
          { valor: 'todos', nome: 'Todos' },
        ],
      },
      tecido,
    ],
  },
  cadeirinha: {
    nome: 'Cadeirinha de bebê', plural: 'cadeirinhas', minutos: 30,
    grupos: [
      {
        chave: 'modelo', nome: 'Tipo',
        opcoes: [{ valor: 'carro', nome: 'Para carro' }, { valor: 'carrinho', nome: 'Carrinho' }],
      },
    ],
  },
  outro: { nome: 'Outra peça', plural: 'outras peças', minutos: 60, grupos: [] },
};

export const tiposDePeca = Object.keys(catalogo) as TipoPeca[];

export const novaPeca = (tipo: TipoPeca, id: string): Peca => ({
  id, tipo, opcoes: {}, quantidade: 1, sinais: [], fotos: [], semFoto: null, descricao: '', movelId: null,
});

export function faltaEscolher(peca: Pick<Peca, 'tipo' | 'opcoes' | 'descricao'>): string[] {
  if (peca.tipo === 'outro') return peca.descricao.trim() ? [] : ['descricao'];
  return catalogo[peca.tipo].grupos.filter((g) => !peca.opcoes[g.chave]).map((g) => g.chave);
}

const nomeDaOpcao = (peca: Pick<Peca, 'tipo' | 'opcoes'>, chave: string) =>
  catalogo[peca.tipo].grupos.find((g) => g.chave === chave)?.opcoes.find((o) => o.valor === peca.opcoes[chave])?.nome;

/** "Sofá retrátil, 3 lugares" */
export function descreverPeca(peca: Pick<Peca, 'tipo' | 'opcoes'> & { descricao?: string }): string {
  const nome = catalogo[peca.tipo].nome;
  if (peca.tipo === 'outro') return peca.descricao?.trim() || nome;
  const principal = nomeDaOpcao(peca, 'modelo')?.toLowerCase();
  const resto = catalogo[peca.tipo].grupos
    .filter((g) => g.chave !== 'modelo' && g.chave !== 'tecido')
    .map((g) => {
      const o = nomeDaOpcao(peca, g.chave);
      return o && (g.chave === 'lugares' ? `${o} lugares` : o.toLowerCase());
    })
    .filter(Boolean);
  return [principal ? `${nome} ${principal}` : nome, ...resto].join(', ');
}

export const nomeDoTecido = (peca: Pick<Peca, 'tipo' | 'opcoes'>) => {
  const n = nomeDaOpcao(peca, 'tecido');
  return n === 'Não sei' ? 'Revestimento a conferir' : n;
};

/** "1 sofá, 2 poltronas" */
export function resumirPecas(pecas: Pick<Peca, 'tipo' | 'quantidade'>[]): string {
  const total = new Map<TipoPeca, number>();
  for (const p of pecas) total.set(p.tipo, (total.get(p.tipo) ?? 0) + p.quantidade);
  return [...total]
    .map(([tipo, n]) => `${n} ${n === 1 ? (catalogo[tipo].singular ?? catalogo[tipo].nome.toLowerCase()) : catalogo[tipo].plural}`)
    .join(', ');
}
