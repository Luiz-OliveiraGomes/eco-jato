export type TipoPeca = 'sofa' | 'colchao' | 'poltrona' | 'cadeira' | 'tapete' | 'banco' | 'cadeirinha' | 'puff' | 'outro';
export type Sinal = 'mancha' | 'dano' | 'urina' | 'mofo' | 'sujeira';
export type Papel = 'cliente' | 'gestao' | 'equipe';

export type Foto = { id: string; uri: string; em: string };

export type Peca = {
  id: string;
  tipo: TipoPeca;
  opcoes: Record<string, string>;
  quantidade: number;
  sinais: Sinal[];
  fotos: Foto[];
  /** Saída escolhida por quem não quer mandar foto. */
  semFoto: null | 'descrever' | 'pessoa';
  descricao: string;
  movelId: string | null;
};

export type Endereco = {
  cep: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
};
export type Contato = { nome: string; celular: string };

/** Janela de chegada. Minutos contados desde a meia-noite, no horário local. */
export type Horario = { data: string; inicio: number; fim: number };
/** Tempo tomado da equipe, já com a duração do serviço. */
export type Ocupacao = { data: string; inicio: number; fim: number };

/** O preço de uma peça, já vezes a quantidade. Em análise, `centavos` é só a parte conhecida. */
export type ItemDePreco = { pecaId: string; estado: 'preco' | 'analise' | 'indisponivel' | 'cortesia'; centavos: number | null; motivos: string[] };
/** `centavos` é o que o cliente paga: `subtotal` menos `desconto`. `combo` diz quais peças receberam o desconto. */
export type ValorDefinido = {
  tipo: 'definido'; centavos: number; origem: 'gestao' | 'tabela' | 'exemplo';
  subtotal?: number; desconto?: number; combo?: string[]; itens?: ItemDePreco[]; versao?: string;
};
export type Valor = { tipo: 'sob_consulta'; conhecido?: number; itens?: ItemDePreco[]; versao?: string } | ValorDefinido;

export type Situacao =
  | 'enviado'
  | 'em_analise'
  | 'orcamento_enviado'
  | 'confirmado'
  | 'a_caminho'
  | 'no_local'
  | 'em_andamento'
  | 'concluido'
  | 'nao_realizado'
  | 'cancelado';

export type Rascunho = {
  /** Identifica o envio. Só muda depois que o pedido é aceito. */
  chave: string;
  pecas: Peca[];
  endereco: Endereco;
  contato: Contato;
  horario: Horario | null;
  envio: 'nenhum' | 'incerto';
};

export type Divergencia = {
  id: string;
  pecaId: string;
  opcoes: Record<string, string>;
  em: string;
  estado: 'aguardando_gestao' | 'aguardando_cliente' | 'resolvida';
  resultado: null | 'mantida' | 'aceita' | 'recusada';
  centavos: number | null;
};

export type Ajuda = {
  id: string;
  etapa: Situacao;
  assunto: string;
  texto: string;
  em: string;
  respondida: boolean;
};

export type FotoExecucao = { pecaId: string; momento: 'antes' | 'depois'; foto: Foto };
export type Execucao = { pecasFeitas: string[]; fotos: FotoExecucao[]; observacao: string };

export type Pedido = {
  id: string;
  numero: string;
  chave: string;
  clienteId: string;
  pecas: Peca[];
  endereco: Endereco;
  contato: Contato;
  horario: Horario;
  duracaoMin: number;
  valor: Valor;
  situacao: Situacao;
  historico: { situacao: Situacao; em: string; por: Papel }[];
  divergencia: Divergencia | null;
  ajudas: Ajuda[];
  execucao: Execucao;
  acoesAplicadas: string[];
  fotosVencemEm: string;
};

export type Movel = {
  id: string;
  clienteId: string;
  apelido: string;
  tipo: TipoPeca;
  opcoes: Record<string, string>;
};
