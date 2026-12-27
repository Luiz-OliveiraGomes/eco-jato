import type { Pedido } from '@/dominio/tipos';
import { custos } from './regras';
import type { Atribuicao, Condicoes, Rede } from './tipos';

export type EstadoGanho = 'previsto' | 'a_receber' | 'retido' | 'pago';
export type Ganho = {
  id: string; pedidoId: string; numero: string; data: string; bairro: string; estado: EstadoGanho;
  bruto: number; comissao: number; repasse: number; custo: number; liquido: number; minutos: number; motivo: string | null;
};

/** Se a peça ou o valor mudou no local, a conta do parceiro muda junto. */
export function condicoesAtuais(p: Pedido, a: Pick<Atribuicao, 'condicoes'>): Condicoes | null {
  const c = a.condicoes;
  if (!c || p.valor.tipo !== 'definido' || p.valor.centavos === c.bruto) return c;
  const bruto = p.valor.centavos;
  const comissao = Math.round((bruto * c.comissaoPct) / 100);
  const liquido = bruto - comissao - c.deslocamento - c.insumos;
  return { ...c, bruto, comissao, repasse: bruto - comissao, liquido, porHora: Math.round(liquido / ((c.servicoMin + c.estradaMin) / 60)) };
}

export function ganhosDe(parceiroId: string, pedidos: Pedido[], rede: Pick<Rede, 'atribuicoes' | 'ocorrencias' | 'ajustes'>): Ganho[] {
  const lista = pedidos.flatMap((p): Ganho[] => {
    const a = rede.atribuicoes[p.id];
    const c = a && condicoesAtuais(p, a);
    if (!c || a.parceiroId !== parceiroId || p.situacao === 'cancelado' || p.situacao === 'enviado') return [];
    const aberta = rede.ocorrencias.some((o) => o.pedidoId === p.id && !o.decisao && o.tipo !== 'duvida');
    const comum = { id: p.id, pedidoId: p.id, numero: p.numero, data: p.horario.data, bairro: p.endereco.bairro, minutos: c.servicoMin + c.estradaMin };
    const fechado = (): EstadoGanho => (a.pago ? 'pago' : aberta ? 'retido' : 'a_receber');
    if (p.situacao === 'nao_realizado') {
      return [{ ...comum, estado: fechado(), bruto: custos.visitaPerdida, comissao: 0, repasse: custos.visitaPerdida, custo: c.deslocamento, liquido: custos.visitaPerdida - c.deslocamento, motivo: 'Visita não realizada' }];
    }
    return [{ ...comum, estado: p.situacao === 'concluido' ? fechado() : 'previsto', bruto: c.bruto, comissao: c.comissao, repasse: c.repasse, custo: c.deslocamento + c.insumos, liquido: c.liquido, motivo: null }];
  });
  const ajustes = rede.ajustes.filter((x) => x.parceiroId === parceiroId).flatMap((x): Ganho[] => {
    const base = pedidos.find((p) => p.id === x.pedidoId);
    return base ? [{
      id: x.id, pedidoId: x.pedidoId, numero: base.numero, data: base.horario.data, bairro: base.endereco.bairro,
      estado: rede.atribuicoes[base.id]?.pago ? 'pago' : 'a_receber', bruto: x.centavos, comissao: 0, repasse: x.centavos, custo: 0, liquido: x.centavos, minutos: 0, motivo: x.motivo,
    }] : [];
  });
  return [...lista, ...ajustes].sort((x, y) => y.data.localeCompare(x.data));
}

export function somar(g: Ganho[]) {
  const s = { bruto: 0, comissao: 0, repasse: 0, custo: 0, liquido: 0, minutos: 0 };
  for (const x of g) for (const k of Object.keys(s) as (keyof typeof s)[]) s[k] += x[k];
  return { ...s, porHora: s.minutos ? Math.round(s.liquido / (s.minutos / 60)) : 0 };
}
