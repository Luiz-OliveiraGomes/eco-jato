/** Todo valor é inteiro, em centavos. Visita, cobrança, recebível e resgate têm cada um o seu estado. */
export type Meio = 'pix' | 'cartao' | 'paypal';

export type EstadoCobranca = 'aguardando' | 'processando' | 'recebida' | 'falhou' | 'vencida' | 'contestada' | 'devolvida';
export type Cobranca = {
  id: string;
  pedidoId: string;
  centavos: number;
  estado: EstadoCobranca;
  meio: Meio | null;
  /** Congelada quando o pagamento entra: taxa nova não muda o que já passou. */
  tarifa: number;
  criadaEm: string;
  recebidaEm: string | null;
  /** Recebido não é o mesmo que livre para repassar. */
  liberadaEm: string | null;
  previstaPara: string | null;
  devolvido: number;
};

export type TipoLancamento = 'saldo' | 'repasse' | 'ajuste' | 'resgate' | 'volta';
/** Livro só de acrescentar. `origem` é única: o mesmo fato nunca entra duas vezes. */
export type Lancamento = { origem: string; parceiroId: string; pedidoId: string | null; tipo: TipoLancamento; centavos: number; em: string; texto: string };

/** `verificar`: não dá para saber se saiu. O dinheiro continua reservado até a resposta definitiva. */
export type EstadoResgate = 'processando' | 'verificar' | 'enviado' | 'falhou';
/** A chave já chega escondida do servidor. O app nunca vê a completa. */
export type ContaParaReceber = { titular: string; instituicao: string; chave: string; verificada: boolean };
export type Resgate = {
  id: string;
  /** Identifica o pedido de resgate: repetir devolve o mesmo. */
  chave: string;
  parceiroId: string;
  centavos: number;
  tarifa: number;
  recebe: number;
  total: number;
  destino: ContaParaReceber;
  protocolo: string;
  estado: EstadoResgate;
  criadoEm: string;
  mudouEm: string;
  /** Por que não saiu, nas palavras da empresa. */
  motivo?: string;
};
/** Vêm do servidor. Sem elas, o resgate não abre. */
export type RegrasDoResgate = { minimo: number; maximo: number | null; tarifa: number; tarifaPorFora: boolean };

export type Financeiro = {
  cobrancas: Record<string, Cobranca>;
  livro: Lancamento[];
  resgates: Resgate[];
  contas: Record<string, ContaParaReceber>;
  regras: RegrasDoResgate | null;
  /** Só o que está habilitado aparece para o cliente. */
  meios: Meio[];
  /** Serviços concluídos antes de existir cobrança no app. */
  anteriores: string[];
};
export const financeiroVazio = (): Financeiro => ({ cobrancas: {}, livro: [], resgates: [], contas: {}, regras: null, meios: [], anteriores: [] });
