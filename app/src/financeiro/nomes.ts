import type { PagamentoDoCliente } from './cobranca';
import type { Impedimento } from './resgate';
import type { EstadoCobranca, EstadoResgate, Meio } from './tipos';

export const nomeDoMeio: Record<Meio, string> = { pix: 'Pix', cartao: 'Cartão', paypal: 'PayPal' };
export const nomeDaCobranca: Record<EstadoCobranca, string> = {
  aguardando: 'Falta o cliente pagar', processando: 'Pagamento em processamento', recebida: 'Cliente pagou', falhou: 'Pagamento não passou', vencida: 'Cobrança vencida', contestada: 'Pagamento contestado', devolvida: 'Valor devolvido',
};
/** As palavras que o cliente vê sobre o próprio pagamento. */
export const nomeDoPagamento: Record<PagamentoDoCliente['estado'], { titulo: string; apoio: string }> = {
  depois: { titulo: 'Só depois do serviço', apoio: 'Nada é cobrado antes da limpeza.' },
  aguardando: { titulo: 'Falta pagar', apoio: 'O serviço já foi feito.' },
  processando: { titulo: 'Conferindo o pagamento', apoio: 'Não precisa pagar de novo.' },
  recebida: { titulo: 'Pago', apoio: 'O recibo fica aqui.' },
  falhou: { titulo: 'O pagamento não passou', apoio: 'Nada foi cobrado.' },
  vencida: { titulo: 'O prazo passou', apoio: 'A Eco Jato manda uma nova cobrança.' },
  contestada: { titulo: 'Em análise', apoio: 'Estamos revendo este pagamento.' },
  devolvida: { titulo: 'Valor devolvido', apoio: 'O prazo para aparecer depende do seu banco.' },
  anterior: { titulo: 'Combinado fora do app', apoio: 'Este serviço é de antes dos pagamentos aqui.' },
  cancelado: { titulo: 'Nada a pagar', apoio: 'A visita não aconteceu.' },
};
export const nomeDoResgate: Record<EstadoResgate, { titulo: string; apoio: string }> = {
  processando: { titulo: 'Pedido recebido', apoio: 'A Eco Jato faz o Pix e marca aqui. O valor já está reservado.' },
  verificar: { titulo: 'Conferindo com o banco', apoio: 'Ainda não há resposta. O valor continua reservado; não peça de novo.' },
  enviado: { titulo: 'Pix enviado', apoio: 'Confira na sua conta do banco.' },
  falhou: { titulo: 'O Pix não saiu', apoio: 'O valor voltou para o seu saldo.' },
};
export const textoDoImpedimento = (i: Impedimento, limites: { minimo: string; maximo: string }) =>
  ({ vazio: 'Digite um valor', saldo: 'Maior que o disponível', minimo: `O mínimo é ${limites.minimo}`, maximo: `O máximo por vez é ${limites.maximo}`, tarifa: 'A tarifa é maior que o valor' })[i];
