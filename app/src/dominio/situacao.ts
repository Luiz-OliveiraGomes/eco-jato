import { ErroApp } from './erro';
import type { Papel, Pedido, Situacao } from './tipos';

const caminhos: Record<Situacao, Partial<Record<Situacao, Papel[]>>> = {
  enviado: { em_analise: ['gestao'], cancelado: ['cliente', 'gestao'] },
  em_analise: { orcamento_enviado: ['gestao'], cancelado: ['cliente', 'gestao'] },
  orcamento_enviado: { confirmado: ['cliente'], em_analise: ['gestao'], cancelado: ['cliente', 'gestao'] },
  confirmado: { a_caminho: ['equipe'], cancelado: ['cliente', 'gestao'] },
  a_caminho: { no_local: ['equipe'], nao_realizado: ['equipe', 'gestao'] },
  no_local: { em_andamento: ['equipe'], nao_realizado: ['equipe', 'gestao'] },
  em_andamento: { concluido: ['equipe'] },
  concluido: {},
  nao_realizado: {},
  cancelado: {},
};
export const situacoes = Object.keys(caminhos) as Situacao[];

export const podeMudar = (de: Situacao, para: Situacao, papel: Papel) => caminhos[de][para]?.includes(papel) ?? false;
export const podeRemarcar = (s: Situacao) => ['enviado', 'em_analise', 'orcamento_enviado', 'confirmado'].includes(s);
export const encerrado = (s: Situacao) => ['concluido', 'nao_realizado', 'cancelado'].includes(s);

export function mudarSituacao(p: Pedido, para: Situacao, papel: Papel, em: string): Pedido {
  if (!podeMudar(p.situacao, para, papel)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
  if (para === 'orcamento_enviado' && p.valor.tipo !== 'definido') throw new ErroApp('VALOR_PENDENTE');
  if (para === 'em_andamento' && p.divergencia && p.divergencia.estado !== 'resolvida') throw new ErroApp('REVISAO_PENDENTE');
  if (para === 'concluido' && p.pecas.some((x) => !p.execucao.pecasFeitas.includes(x.id))) throw new ErroApp('PECA_PENDENTE');
  return { ...p, situacao: para, historico: [...p.historico, { situacao: para, em, por: papel }] };
}

/** Texto para o cliente. "Enviado" nunca se confunde com visita confirmada. */
export const textoDaSituacao: Record<Situacao, { titulo: string; apoio: string }> = {
  enviado: { titulo: 'Pedido enviado', apoio: 'A visita ainda não está confirmada.' },
  em_analise: { titulo: 'Em análise', apoio: 'Estamos conferindo as peças e o valor.' },
  orcamento_enviado: { titulo: 'Valor pronto', apoio: 'Aceite para confirmar a visita.' },
  confirmado: { titulo: 'Visita confirmada', apoio: 'O horário está reservado para você.' },
  a_caminho: { titulo: 'Equipe a caminho', apoio: 'Deixe a peça livre para a limpeza.' },
  no_local: { titulo: 'Equipe no local', apoio: 'Conferindo as peças com você.' },
  em_andamento: { titulo: 'Limpando', apoio: 'O relatório chega quando terminar.' },
  concluido: { titulo: 'Pronto', apoio: 'O relatório está guardado aqui.' },
  nao_realizado: { titulo: 'Visita não realizada', apoio: 'Fale com a gente para combinar outra.' },
  cancelado: { titulo: 'Cancelado', apoio: 'O horário foi liberado.' },
};

const ordem: Situacao[][] = [
  ['enviado'], ['em_analise', 'orcamento_enviado'], ['confirmado'], ['a_caminho', 'no_local', 'em_andamento'], ['concluido'],
];
const nomes = ['Enviado', 'Análise', 'Confirmado', 'Visita', 'Pronto'];
export type Passo = { nome: string; estado: 'feito' | 'atual' | 'depois' };
export function passosDoPedido(s: Situacao): Passo[] {
  const atual = ordem.findIndex((g) => g.includes(s));
  return nomes.map((nome, i) => ({
    nome,
    estado: i < atual || s === 'concluido' ? 'feito' : i === atual ? 'atual' : 'depois',
  }));
}
