import type { Banco } from '@/dados/servidor-demo';
import type { Horario, Ocupacao, TipoPeca } from '@/dominio/tipos';
import type { Financeiro } from '@/financeiro/tipos';

/** Situação do cadastro e disponibilidade são coisas separadas: aprovado pode pausar sem perder nada. */
export type SituacaoCadastro = 'rascunho' | 'em_analise' | 'ajustes' | 'aprovado' | 'recusado' | 'suspenso';

export type Disponibilidade = { dias: number[]; inicio: number; fim: number; bloqueios: Ocupacao[] };
export type Avaliacao = { id: string; nota: number; marcas: string[]; texto: string; em: string; autor: string; pecas: string };
/** Trabalho do portfólio. Na demonstração é um desenho, nunca foto de casa de cliente. */
export type Trabalho = { id: string; tipo: TipoPeca; titulo: string };
/** Contagens simples. As porcentagens são calculadas na hora de mostrar. */
export type Indicadores = { convites: number; aceitos: number; visitas: number; pontuais: number; retornos: number };

export type Parceiro = {
  id: string;
  /** Conta de quem fez o cadastro. */
  dono?: string;
  nome: string;
  sobre: string;
  cor: number;
  /** Retrato guardado no servidor. Sem ele, aparecem as iniciais. */
  foto?: string;
  bairro: string;
  /** Centro aproximado da área atendida, no mapa. Nunca é o endereço da pessoa. */
  x: number;
  y: number;
  alcanceKm: number;
  especialidades: TipoPeca[];
  equipamentos: string[];
  /** Multiplica a tabela fictícia da Eco Jato. */
  disponibilidade: Disponibilidade;
  pausado: boolean;
  situacao: SituacaoCadastro;
  motivo: string | null;
  servicos: number;
  resumo: { soma: number; total: number };
  avaliacoes: Avaliacao[];
  portfolio: Trabalho[];
  indicadores: Indicadores;
};

/** Tudo o que a pessoa precisa saber antes de aceitar. Fica congelado no convite. */
export type Condicoes = {
  bruto: number;
  comissaoPct: number;
  comissao: number;
  repasse: number;
  km: number;
  deslocamento: number;
  insumos: number;
  liquido: number;
  servicoMin: number;
  estradaMin: number;
  porHora: number;
};

export type EstadoConvite = 'aberto' | 'aceito' | 'recusado' | 'vencido' | 'retirado';
export type Convite = {
  id: string;
  parceiroId: string;
  tipo: 'novo' | 'remarcacao';
  /** Nome escolhido pelo próprio cliente não precisa de outra aprovação dele. */
  origem: 'cliente' | 'eco' | 'gestao';
  horario: Horario;
  condicoes: Condicoes;
  criadoEm: string;
  venceEm: string;
  estado: EstadoConvite;
  motivo: string | null;
};

/** Com quem está a vez. */
export type Vez =
  | 'parceiro' // convite aberto
  | 'cliente_escolher' // recusou, venceu ou desistiu: o cliente decide
  | 'cliente_aprovar' // a Eco Jato indicou alguém: falta o sim do cliente
  | 'gestao_confirmar' // aceito dos dois lados
  | 'gestao_distribuir' // ninguém aceitou
  | 'confirmado'
  | 'encerrado';

export type Passagem = { em: string; por: 'cliente' | 'parceiro' | 'gestao' | 'sistema'; texto: string };

export type Atribuicao = {
  pedidoId: string;
  modo: 'escolhido' | 'eco';
  vez: Vez;
  convites: Convite[];
  /** Quem aceitou. Só com este campo o horário fica reservado. */
  parceiroId: string | null;
  condicoes: Condicoes | null;
  linha: Passagem[];
  avaliacao: Avaliacao | null;
  /** Pago antes de existir o financeiro no app. */
  pago: boolean;
};

export type TipoOcorrencia = 'reclamacao' | 'garantia' | 'repasse' | 'duvida';
export type DecisaoOcorrencia = 'retorno_pago' | 'ajuste_repasse' | 'sem_mudanca';
export type Ocorrencia = {
  id: string;
  tipo: TipoOcorrencia;
  pedidoId: string;
  parceiroId: string;
  texto: string;
  em: string;
  decisao: DecisaoOcorrencia | null;
};
export type Ajuste = { id: string; pedidoId: string; parceiroId: string; centavos: number; motivo: string };

export type Rede = {
  parceiros: Parceiro[];
  atribuicoes: Record<string, Atribuicao>;
  ocorrencias: Ocorrencia[];
  ajustes: Ajuste[];
  comissaoPct: number;
};

export type Escolha = { modo: 'eco' } | { modo: 'escolhido'; parceiroId: string };

/** Pedidos, rede de parceiros e dinheiro no mesmo banco. */
export type Mundo = Banco & { rede: Rede; financeiro: Financeiro };
