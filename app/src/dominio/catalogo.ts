import type { Peca, Sinal, TipoPeca } from './tipos';

export type Opcao = { valor: string; nome: string };
/** `se`: só pergunta quando a outra resposta é uma destas. `metros`: a pessoa escreve a medida. */
export type Grupo = { chave: string; nome: string; opcoes: Opcao[]; metros?: boolean; se?: Record<string, string[]> };
type ItemCatalogo = { nome: string; singular?: string; plural: string; minutos: number; grupos: Grupo[] };

const opcoes = (o: Record<string, string>): Opcao[] => Object.entries(o).map(([valor, nome]) => ({ valor, nome }));
const tecido: Grupo = { chave: 'tecido', nome: 'Revestimento', opcoes: opcoes({ tecido: 'Tecido', couro: 'Couro', nao_sei: 'Não sei' }) };
const metros = (chave: string, nome: string, se?: Grupo['se']): Grupo => ({ chave, nome, opcoes: [], metros: true, se });

/** As durações ainda são estimativa. */
export const catalogo: Record<TipoPeca, ItemCatalogo> = {
  sofa: {
    nome: 'Sofá', plural: 'sofás', minutos: 90,
    grupos: [
      { chave: 'modelo', nome: 'Modelo', opcoes: opcoes({ fixo: 'Simples', canto: 'Em L', retratil: 'Retrátil' }) },
      { chave: 'lugares', nome: 'Lugares', opcoes: ['2', '3', '4', '5'].map((n) => ({ valor: n, nome: n === '5' ? '5 ou mais' : n })) },
      metros('largura', 'Largura em metros', { modelo: ['retratil'] }),
      tecido,
    ],
  },
  colchao: {
    nome: 'Colchão', plural: 'colchões', minutos: 60,
    grupos: [
      { chave: 'tamanho', nome: 'Tamanho, com a base', opcoes: opcoes({ solteiro: 'Solteiro', casal: 'Casal', queen: 'Queen', king: 'King' }) },
      { chave: 'cabeceira', nome: 'Limpar a cabeceira também?', opcoes: opcoes({ nao: 'Não', sim: 'Sim' }) },
    ],
  },
  poltrona: {
    nome: 'Poltrona', plural: 'poltronas', minutos: 30,
    grupos: [{ chave: 'modelo', nome: 'Modelo', opcoes: opcoes({ fixa: 'Fixa', amamentacao: 'De amamentação', reclinavel: 'Outra reclinável' }) }, tecido],
  },
  cadeira: { nome: 'Cadeira de jantar', singular: 'cadeira', plural: 'cadeiras', minutos: 15, grupos: [] },
  tapete: {
    nome: 'Tapete', plural: 'tapetes', minutos: 40,
    grupos: [
      { chave: 'estilo', nome: 'Estilo', opcoes: opcoes({ carpete: 'Estilo carpete', peludo: 'Peludo', outro: 'Outro' }) },
      metros('largura', 'Largura em metros', { estilo: ['carpete', 'outro'] }),
      metros('comprimento', 'Comprimento em metros', { estilo: ['carpete', 'outro'] }),
    ],
  },
  banco: {
    nome: 'Bancos de carro', singular: 'conjunto de bancos', plural: 'conjuntos de bancos', minutos: 90,
    grupos: [{ chave: 'veiculo', nome: 'Veículo', opcoes: opcoes({ '5': '5 lugares', '7': '7 lugares', outro: 'Outro' }) }, tecido],
  },
  cadeirinha: {
    nome: 'Cadeira de bebê', singular: 'cadeira de bebê', plural: 'cadeiras de bebê', minutos: 30,
    grupos: [{ chave: 'modelo', nome: 'Tipo', opcoes: opcoes({ carro: 'Cadeira', carrinho: 'Carrinho' }) }],
  },
  puff: { nome: 'Puff', plural: 'puffs', minutos: 15, grupos: [{ chave: 'tamanho', nome: 'Tamanho', opcoes: opcoes({ pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande' }) }] },
  outro: { nome: 'Outra peça', plural: 'outras peças', minutos: 60, grupos: [] },
};
export const nomeDoSinal: Record<Sinal, string> = { mancha: 'Mancha', urina: 'Urina de pet', mofo: 'Mofo', sujeira: 'Sujeira pesada', dano: 'Rasgo ou parte solta' };
export const sinais = (Object.keys(nomeDoSinal) as Sinal[]).map((valor) => ({ valor, nome: nomeDoSinal[valor] }));

/** "2,20" vira 220 centímetros. Nulo quando não parece medida de móvel. */
export function lerMedida(texto: string): number | null {
  const t = texto.replace(',', '.').replace(/\s*m?\s*$/, '');
  if (!/^\d{1,2}(\.\d{0,2})?$/.test(t)) return null;
  const cm = Math.round(Number(t) * 100);
  return cm >= 20 && cm <= 2000 ? cm : null;
}
/** O que a pessoa pode digitar em um campo de metros. */
export const limparMedida = (t: string) => t.replace('.', ',').replace(/[^\d,]/g, '').replace(/^(\d{0,2})\d*(,\d{0,2})?.*$/, '$1$2');
const emMetros = (texto: string) => { const cm = lerMedida(texto); return cm && (cm / 100).toFixed(2).replace('.', ','); };

/** As perguntas que valem para as respostas já dadas. */
export const gruposDe = (peca: Pick<Peca, 'tipo' | 'opcoes'>) =>
  catalogo[peca.tipo].grupos.filter((g) => !g.se || Object.entries(g.se).every(([chave, valores]) => valores.includes(peca.opcoes[chave])));
/** Uma peça comum de cada tipo, para os desenhos. */
export const exemploDe = (tipo: TipoPeca) => ({ tipo, opcoes: Object.fromEntries(catalogo[tipo].grupos.filter((g) => !g.metros).map((g) => [g.chave, g.opcoes[0].valor])) });
export const naoAtendemos = (peca: Pick<Peca, 'tipo' | 'opcoes'>) => peca.tipo === 'tapete' && peca.opcoes.estilo === 'peludo';

export const tiposDePeca = Object.keys(catalogo) as TipoPeca[];

export const novaPeca = (tipo: TipoPeca, id: string): Peca => ({
  id, tipo, opcoes: {}, quantidade: 1, sinais: [], fotos: [], semFoto: null, descricao: '', movelId: null,
});

export function faltaEscolher(peca: Pick<Peca, 'tipo' | 'opcoes' | 'descricao'>): string[] {
  if (peca.tipo === 'outro') return peca.descricao.trim() ? [] : ['descricao'];
  return gruposDe(peca).filter((g) => (g.metros ? !lerMedida(peca.opcoes[g.chave] ?? '') : !peca.opcoes[g.chave])).map((g) => g.chave);
}

const nomeDaOpcao = (peca: Pick<Peca, 'tipo' | 'opcoes'>, chave: string) =>
  catalogo[peca.tipo].grupos.find((g) => g.chave === chave)?.opcoes.find((o) => o.valor === peca.opcoes[chave])?.nome;

/** "Sofá retrátil, 3 lugares" */
export function descreverPeca(peca: Pick<Peca, 'tipo' | 'opcoes'> & { descricao?: string }): string {
  const nome = catalogo[peca.tipo].nome;
  if (peca.tipo === 'outro') return peca.descricao?.trim() || nome;
  const { opcoes: o } = peca;
  const escolhido = (chave: string) => nomeDaOpcao(peca, chave)?.toLowerCase();
  const modelo = escolhido('modelo');
  const medidas = gruposDe(peca).filter((g) => g.metros).map((g) => emMetros(o[g.chave] ?? '')).filter(Boolean);
  return [
    modelo ? `${nome} ${modelo}` : nome,
    escolhido('lugares') && `${escolhido('lugares')} lugares`,
    escolhido('tamanho'), escolhido('estilo'), escolhido('veiculo'),
    peca.tipo === 'colchao' && o.cabeceira === 'sim' && 'com cabeceira',
    medidas.length > 0 && `${medidas.join(' × ')} m`,
  ].filter(Boolean).join(', ');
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
