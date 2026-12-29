import type { PrecoDado } from '@/dominio/precos';
import type { Horario, Pedido, Situacao, TipoPeca } from '@/dominio/tipos';
import type { Meio } from '@/financeiro/tipos';
import type { CandidaturaDaGestao, Decisao } from '@/parceiros/dominio/candidatura';
import type { Atribuicao, Parceiro } from '@/parceiros/dominio/tipos';
import type { PedidoDeExclusao } from '~/servidor/exclusoes';
import type { PagamentosDaGestao } from '~/servidor/pedidos';
import { chamar } from './remoto';

export type PedidoDaGestao = { pedido: Pedido; /** O celular do contato é o mesmo confirmado por código. */ confirmado: boolean; recebido: { meio: Meio; em: string } | null; /** Nulo: vai a equipe própria. */ rede: RedeDoPedido | null };
export type RedeDoPedido = { vez: Atribuicao['vez']; mudanca: Horario | null; venceEm: string | null; parceiro: { id: string; nome: string; celular: string } | null; /** Em centavos. Nulo enquanto não há preço. */ divisao: { parceiro: number; empresa: number } | null };
export type ParceiroDaGestao = { parceiro: Parceiro; celular: string; usado: boolean; visitas: number };
export type Ficha = { nome: string; celular: string; sobre: string; bairro: string; cidade: string; alcanceKm: number; especialidades: TipoPeca[]; dias: number[]; inicio: number; fim: number; folgas: string[] };
const pedir = <T,>(acao: string, corpo?: object) => chamar<T>('gestao', acao, corpo);
/** O que a empresa faz com os pedidos. O servidor confere quem é a cada chamada. */
export const gestao = {
  lista: () => pedir<PedidoDaGestao[]>('lista'),
  confirmar: (id: string) => pedir('confirmar', { id }),
  mandarValor: (id: string, precos: Record<string, PrecoDado>, combo: string[]) => pedir('valor', { id, precos, combo }),
  cancelar: (id: string) => pedir('cancelar', { id }),
  responder: (id: string, ajuda: string) => pedir('responder', { id, ajuda }),
  avancar: (id: string, para: Situacao) => pedir('avancar', { id, para }),
  parceiroRespondeu: (id: string, sim: boolean) => pedir('parceiro-respondeu', { id, sim }),
  parceiroDesistiu: (id: string) => pedir('parceiro-desistiu', { id }),
  candidatos: (id: string) => pedir<{ id: string; nome: string; km: number | null }[]>('candidatos', { id }),
  chamar: (id: string, parceiro: string) => pedir('chamar', { id, parceiro }),
  nossaEquipe: (id: string) => pedir('nossa-equipe', { id }),
  parceiros: () => pedir<ParceiroDaGestao[]>('parceiros'),
  /** `retrato`: vazio mantém o que já existe; nulo tira. */
  salvarParceiro: (id: string, ficha: Ficha, retrato: string | null) => pedir('parceiro-salvar', { id, ficha, retrato }),
  pausarParceiro: (id: string, pausado: boolean) => pedir('parceiro-pausar', { id, pausado }),
  apagarParceiro: (id: string) => pedir('parceiro-apagar', { id }),
  candidaturas: () => pedir<CandidaturaDaGestao[]>('candidaturas'),
  /** JPEG em base64. Só abre para os donos. */
  fotoDaCandidatura: async (id: string) => (await pedir<{ corpo: string }>('candidatura-foto', { id })).corpo,
  decidirCandidatura: (id: string, versao: number, para: Decisao, d: { motivo?: string; conferido?: string[] }) => pedir('candidatura-decidir', { id, versao, para, ...d }),
  pagamentos: () => pedir<PagamentosDaGestao>('pagamentos'),
  /** Só marca: o Pix é feito no banco da empresa. */
  pagar: (id: string, pago: boolean, motivo: string) => pedir('pagar', { id, pago, motivo }),
  liberarIda: (id: string) => pedir('liberar-ida', { id }),
  exclusoes: () => pedir<PedidoDeExclusao[]>('exclusoes'),
  excluirConta: (id: string) => pedir('excluir', { id }),
  manterConta: (id: string) => pedir('manter', { id }),
  receber: (id: string, meio: Meio | null) => pedir('receber', { id, meio }),
};
