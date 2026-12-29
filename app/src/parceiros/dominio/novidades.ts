import type { MeuTrabalho } from '../estado/guardado';

export type Novidade = { chave: string; titulo: string; texto: string; rota: string };

/** O que vale um aviso no celular. Sem nome, endereço nem valor: aparece na tela bloqueada. */
export function novidadesDe(d: Pick<MeuTrabalho, 'convites' | 'servicos' | 'carteira'>): Novidade[] {
  return [
    ...d.convites.map(({ convite: c }) => ({
      chave: `convite:${c.id}`, rota: '/parceiro',
      ...(c.tipo === 'remarcacao' ? { titulo: 'Mudança de horário', texto: 'O cliente pediu outro horário. Veja se dá.' } : { titulo: 'Novo convite', texto: 'Abra para ver o horário e responder.' }),
    })),
    ...d.servicos.filter((s) => s.atribuicao.vez === 'confirmado').map((s) => ({ chave: `visita:${s.pedido.id}`, titulo: 'Visita confirmada', texto: 'O endereço já está na sua agenda.', rota: '/parceiro/agenda' })),
    ...d.carteira.resgates.filter((r) => r.estado === 'enviado' || r.estado === 'falhou').map((r) => ({
      chave: `resgate:${r.id}`, rota: '/parceiro/ganhos',
      ...(r.estado === 'enviado' ? { titulo: 'Pix enviado', texto: 'Seu resgate foi pago.' } : { titulo: 'O Pix não saiu', texto: 'O valor voltou para o seu saldo.' }),
    })),
  ];
}
