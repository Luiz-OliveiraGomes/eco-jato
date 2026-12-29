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
  | 'CADASTRO_INCOMPLETO'
  | 'PIX_INVALIDO'
  | 'JA_REPASSADO'
  | 'FOTO_PERDIDA'
  | 'SEM_SERVIDOR'
  | 'SEM_SESSAO'
  | 'MUITOS_PEDIDOS'
  | 'ENTRADA_INDISPONIVEL'
  | 'CELULAR_INVALIDO'
  | 'CELULAR_NAO_CONFIRMADO'
  | 'ENVIO_FALHOU'
  | 'REDE_RECUSOU'
  | 'REDE_DESLIGADA'
  | 'CODIGO_ERRADO'
  | 'CODIGO_VENCIDO'
  | 'MUITAS_TENTATIVAS'
  | 'SEM_CONTA_PARA_RECEBER'
  | 'SALDO_INSUFICIENTE'
  | 'VALOR_DO_RESGATE'
  | 'RESGATE_DIFERENTE';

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
  PIX_INVALIDO: 'Confira a chave Pix, o titular e o banco.',
  JA_REPASSADO: 'O parceiro já resgatou este valor. Não dá para desfazer.',
  CADASTRO_INCOMPLETO: 'Falta completar uma parte do cadastro.',
  FOTO_PERDIDA: 'Uma das fotos não está mais neste aparelho. Volte e tire de novo.',
  SEM_SERVIDOR: 'O envio ainda não está ligado nesta versão. Seu pedido continua guardado aqui.',
  SEM_SESSAO: 'Confirme seu celular de novo para continuar.',
  MUITOS_PEDIDOS: 'Você já tem vários pedidos abertos. Fale com a gente pelo WhatsApp.',
  ENTRADA_INDISPONIVEL: 'A entrada por código ainda não está disponível. Seus pedidos continuam neste aparelho.',
  CELULAR_INVALIDO: 'Confira o número com DDD.',
  CELULAR_NAO_CONFIRMADO: 'Falta confirmar seu celular para enviar o pedido.',
  ENVIO_FALHOU: 'O código não saiu. Tente de novo.',
  REDE_RECUSOU: 'A entrada não foi concluída. Tente de novo ou use o celular.',
  REDE_DESLIGADA: 'Esta forma de entrar ainda não está ligada. Use o celular.',
  CODIGO_ERRADO: 'Código errado. Confira e tente de novo.',
  CODIGO_VENCIDO: 'Este código venceu. Peça outro.',
  MUITAS_TENTATIVAS: 'Muitas tentativas. Espere um pouco e peça outro código.',
  SEM_CONTA_PARA_RECEBER: 'Ainda não há uma conta verificada para receber.',
  SALDO_INSUFICIENTE: 'O valor é maior que o disponível.',
  VALOR_DO_RESGATE: 'Confira o valor do resgate.',
  RESGATE_DIFERENTE: 'Este resgate já foi pedido com outro valor. Veja no extrato.',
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
