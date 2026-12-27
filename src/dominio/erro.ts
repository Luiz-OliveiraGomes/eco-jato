export type CodigoErro =
  | 'SEM_CONEXAO'
  | 'SEM_RESPOSTA'
  | 'HORARIO_OCUPADO'
  | 'PEDIDO_JA_ENVIADO'
  | 'PEDIDO_INCOMPLETO'
  | 'MUDANCA_NAO_PERMITIDA'
  | 'VALOR_PENDENTE'
  | 'PECA_PENDENTE'
  | 'REVISAO_PENDENTE'
  | 'NAO_ENCONTRADO'
  | 'PARCEIRO_INDISPONIVEL'
  | 'CONVITE_ENCERRADO'
  | 'CADASTRO_INCOMPLETO';

const mensagens: Record<CodigoErro, string> = {
  SEM_CONEXAO: 'Sem conexão. Nada foi perdido, tente de novo.',
  SEM_RESPOSTA: 'A conexão caiu durante o envio. Tente de novo: o pedido não será repetido.',
  HORARIO_OCUPADO: 'Esse horário acabou de ser ocupado. Escolha outro.',
  PEDIDO_JA_ENVIADO: 'Este pedido já tinha chegado. Veja em Pedidos.',
  PEDIDO_INCOMPLETO: 'Falta completar uma parte do pedido.',
  MUDANCA_NAO_PERMITIDA: 'Este pedido já mudou de etapa. Atualize a tela.',
  VALOR_PENDENTE: 'Informe o valor antes de enviar.',
  PECA_PENDENTE: 'Marque todas as peças como prontas.',
  REVISAO_PENDENTE: 'Aguarde a revisão da peça diferente.',
  NAO_ENCONTRADO: 'Não encontramos este pedido.',
  PARCEIRO_INDISPONIVEL: 'Esse profissional não está disponível agora. Escolha outro.',
  CONVITE_ENCERRADO: 'Este convite não está mais aberto.',
  CADASTRO_INCOMPLETO: 'Falta completar uma parte do cadastro.',
};

export class ErroApp extends Error {
  codigo: CodigoErro;
  constructor(codigo: CodigoErro) {
    super(mensagens[codigo]);
    this.name = 'ErroApp';
    this.codigo = codigo;
  }
}

export const mensagemDe = (e: unknown) =>
  e instanceof ErroApp ? e.message : 'Algo não funcionou. Tente de novo.';
