import type { Pedido } from '@/dominio/tipos';
import type { Rede } from './tipos';

export type PassoDoRoteiro = { n: number; quem: 'Cliente' | 'Parceiro' | 'Gestão'; texto: string; rota: string; verComo?: string };
export const totalDoRoteiro = 7;

/** Olha o último pedido do cliente de teste e diz qual perfil age agora. */
export function proximoPasso(rede: Rede, pedidos: Pedido[], cliente: string): PassoDoRoteiro {
  const p = pedidos.findLast((x) => x.clienteId === cliente && rede.atribuicoes[x.id] && x.situacao !== 'cancelado');
  const inicio: PassoDoRoteiro = { n: 1, quem: 'Cliente', texto: 'Peça uma limpeza e escolha no mapa', rota: '/' };
  if (!p) return inicio;
  const a = rede.atribuicoes[p.id];
  const convite = a.convites.find((c) => c.estado === 'aberto');
  const nome = (id?: string | null) => rede.parceiros.find((q) => q.id === id)?.nome ?? 'O parceiro';
  if (convite) return { n: 2, quem: 'Parceiro', texto: `${nome(convite.parceiroId)} responde o convite`, rota: `/parceiro/convite/${p.id}`, verComo: convite.parceiroId };
  if (a.vez === 'cliente_escolher') return { n: 2, quem: 'Cliente', texto: 'Escolha outra pessoa', rota: `/pedido/${p.id}` };
  if (a.vez === 'gestao_distribuir') return { n: 2, quem: 'Gestão', texto: 'Encontre alguém para o pedido', rota: `/gestao/parceiros/servico/${p.id}` };
  if (a.vez === 'cliente_aprovar') return { n: 3, quem: 'Cliente', texto: `Aprove ${nome(a.parceiroId)}`, rota: `/pedido/${p.id}` };
  if (a.vez === 'gestao_confirmar') return { n: 3, quem: 'Gestão', texto: 'Confirme a visita', rota: `/gestao/parceiros/servico/${p.id}` };
  if (p.divergencia?.estado === 'aguardando_gestao') return { n: 4, quem: 'Gestão', texto: 'Revise a peça diferente', rota: `/gestao/${p.id}` };
  if (p.divergencia?.estado === 'aguardando_cliente') return { n: 4, quem: 'Cliente', texto: 'Responda sobre o novo valor', rota: `/pedido/${p.id}` };
  if (a.vez === 'confirmado') return { n: 4, quem: 'Parceiro', texto: `${nome(a.parceiroId)} faz a visita`, rota: `/parceiro/visita/${p.id}`, verComo: a.parceiroId! };
  if (p.situacao === 'concluido' && !a.avaliacao) return { n: 5, quem: 'Cliente', texto: 'Veja o relatório e avalie', rota: `/pedido/${p.id}` };
  if (!a.pago) return { n: 6, quem: 'Gestão', texto: 'Libere o repasse', rota: `/gestao/parceiros/servico/${p.id}` };
  return { n: 7, quem: 'Parceiro', texto: 'Veja o dinheiro nos ganhos', rota: '/parceiro/ganhos', verComo: a.parceiroId! };
}
