import { dataLocal, horaDe, nomeDoDia } from '@/dominio/agenda';
import { textoDaSituacao } from '@/dominio/situacao';
import type { EstadoGanho } from './ganhos';
import type { SituacaoCadastro, TipoOcorrencia, Vez } from './tipos';

export const nomeDaSituacao: Record<SituacaoCadastro, string> = {
  rascunho: 'Cadastro incompleto', em_analise: 'Em análise', ajustes: 'Precisa de ajuste', aprovado: 'Aprovado', recusado: 'Não aprovado', suspenso: 'Suspenso',
};
export const nomeDaVez: Record<Vez, string> = {
  parceiro: 'Esperando resposta', cliente_escolher: 'Cliente vai escolher', cliente_aprovar: 'Cliente vai aprovar', gestao_confirmar: 'Falta confirmar',
  gestao_distribuir: 'Sem prestador', confirmado: 'Confirmado', encerrado: 'Encerrado',
};
export const nomeDoGanho: Record<EstadoGanho, string> = { previsto: 'Previsto', a_receber: 'A receber', retido: 'Em análise', disponivel: 'No seu saldo', pago: 'Pago' };
export const nomeDaOcorrencia: Record<TipoOcorrencia, string> = { reclamacao: 'Reclamação', garantia: 'Garantia', repasse: 'Divergência de repasse', duvida: 'Dúvida' };
export const diasDaSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
/** Quem vai é uma pessoa só: os mesmos textos, sem falar em equipe. */
export const textoComParceiro: typeof textoDaSituacao = {
  ...textoDaSituacao, a_caminho: { ...textoDaSituacao.a_caminho, titulo: 'A caminho' }, no_local: { ...textoDaSituacao.no_local, titulo: 'No local' },
};
export function textoDoPrazo(venceEm: string, agora: Date): string {
  const fim = new Date(venceEm);
  const min = Math.ceil((fim.getTime() - agora.getTime()) / 60_000);
  if (min <= 0) return 'Prazo encerrado';
  if (min <= 90) return `Responda em ${min} min`;
  const dia = nomeDoDia(dataLocal(fim), agora);
  return `Até ${dia === 'Hoje' || dia === 'Amanhã' ? dia.toLowerCase() : dia.split(',')[0].toLowerCase()}, ${horaDe(venceEm)}`;
}
