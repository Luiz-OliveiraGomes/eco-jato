import type { EstadoGanho } from './ganhos';
import type { SituacaoCadastro, TipoOcorrencia, Vez } from './tipos';

export const nomeDaSituacao: Record<SituacaoCadastro, string> = {
  rascunho: 'Cadastro incompleto', em_analise: 'Em análise', ajustes: 'Precisa de ajuste', aprovado: 'Aprovado', recusado: 'Não aprovado', suspenso: 'Suspenso',
};
export const nomeDaVez: Record<Vez, string> = {
  parceiro: 'Esperando resposta', cliente_escolher: 'Cliente vai escolher', cliente_aprovar: 'Cliente vai aprovar', gestao_confirmar: 'Confirmar visita',
  gestao_distribuir: 'Sem prestador', confirmado: 'Confirmado', encerrado: 'Encerrado',
};
export const nomeDoGanho: Record<EstadoGanho, string> = { previsto: 'Previsto', a_receber: 'A receber', retido: 'Em revisão', pago: 'Pago' };
export const nomeDaOcorrencia: Record<TipoOcorrencia, string> = { reclamacao: 'Reclamação', garantia: 'Garantia', repasse: 'Divergência de repasse', duvida: 'Dúvida' };
export const diasDaSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
