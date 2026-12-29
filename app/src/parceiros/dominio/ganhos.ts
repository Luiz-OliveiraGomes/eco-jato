import type { Pedido } from '@/dominio/tipos';
import type { Financeiro } from '@/financeiro/tipos';
import { custos } from './regras';
import type { Atribuicao, Condicoes, Rede } from './tipos';

/**
 * previsto: serviço por fazer ou cliente que ainda não pagou. a_receber: pago, ainda não liberado.
 * retido: em revisão. disponivel: entrou no saldo. pago: acertado antes do financeiro no app.
 */
export type EstadoGanho = 'previsto' | 'a_receber' | 'retido' | 'disponivel' | 'pago';
export type Ganho = {
  id: string; pedidoId: string; numero: string; data: string; bairro: string; estado: EstadoGanho;
  bruto: number; comissao: number; repasse: number; custo: number; liquido: number; minutos: number; motivo: string | null;
  feito: boolean;
  /** Só existe quando há pagamento do cliente. Nulo: sem data informada. */
  previstaPara?: string | null;
  tarifa: number;
};
export const repasseDaVisita = custos.visitaPerdida;

/** Peça fora da tabela: a empresa ainda vai definir o preço. */
export const semValor = (c: Pick<Condicoes, 'bruto'>) => c.bruto === 0;
/** Se a peça ou o valor mudou no local, a conta do parceiro muda junto. */
export function condicoesAtuais(p: Pedido, a: Pick<Atribuicao, 'condicoes'>): Condicoes | null {
  const c = a.condicoes;
  if (!c || p.valor.tipo !== 'definido') return c;
  // O desconto do combo é da Eco Jato: não diminui sozinho o repasse combinado.
  const bruto = p.valor.subtotal ?? p.valor.centavos;
  if (bruto === c.bruto) return c;
  const comissao = Math.round((bruto * c.comissaoPct) / 100);
  const liquido = bruto - comissao - c.deslocamento - c.insumos;
  return { ...c, bruto, comissao, repasse: bruto - comissao, liquido, porHora: Math.round(liquido / ((c.servicoMin + c.estradaMin) / 60)) };
}

export function ganhosDe(parceiroId: string, pedidos: Pedido[], rede: Pick<Rede, 'atribuicoes' | 'ocorrencias' | 'ajustes'>, f: Pick<Financeiro, 'cobrancas' | 'livro'>): Ganho[] {
  const noSaldo = (origem: string) => f.livro.some((l) => l.origem === origem);
  const lista = pedidos.flatMap((p): Ganho[] => {
    const a = rede.atribuicoes[p.id];
    const c = a && condicoesAtuais(p, a);
    if (!c || a.parceiroId !== parceiroId || p.situacao === 'cancelado' || p.situacao === 'enviado' || semValor(c)) return [];
    const aberta = rede.ocorrencias.some((o) => o.pedidoId === p.id && !o.decisao && o.tipo !== 'duvida');
    const cobranca = f.cobrancas[p.id];
    const comum = { id: p.id, pedidoId: p.id, numero: p.numero, data: p.horario.data, bairro: p.endereco.bairro, minutos: c.servicoMin + c.estradaMin, feito: p.situacao === 'concluido', tarifa: cobranca?.tarifa ?? 0, ...(cobranca?.recebidaEm && { previstaPara: cobranca.previstaPara }) };
    const fechado = (): EstadoGanho => {
      if (a.pago) return 'pago';
      if (noSaldo(`repasse:${p.id}`)) return 'disponivel';
      if (aberta || cobranca?.estado === 'contestada' || cobranca?.estado === 'devolvida') return 'retido';
      return p.situacao === 'nao_realizado' || cobranca?.recebidaEm ? 'a_receber' : 'previsto';
    };
    if (p.situacao === 'nao_realizado') {
      return [{ ...comum, estado: fechado(), bruto: repasseDaVisita, comissao: 0, repasse: repasseDaVisita, custo: c.deslocamento, liquido: repasseDaVisita - c.deslocamento, motivo: 'Visita não realizada' }];
    }
    return [{ ...comum, estado: p.situacao === 'concluido' ? fechado() : 'previsto', bruto: c.bruto, comissao: c.comissao, repasse: c.repasse, custo: c.deslocamento + c.insumos, liquido: c.liquido, motivo: null }];
  });
  const ajustes = rede.ajustes.filter((x) => x.parceiroId === parceiroId).flatMap((x): Ganho[] => {
    const base = pedidos.find((p) => p.id === x.pedidoId);
    const doServico = lista.find((g) => g.pedidoId === x.pedidoId);
    return base ? [{
      id: x.id, pedidoId: x.pedidoId, numero: base.numero, data: base.horario.data, bairro: base.endereco.bairro,
      estado: noSaldo(`ajuste:${x.id}`) ? 'disponivel' : (doServico?.estado ?? 'previsto'), feito: true, tarifa: 0, previstaPara: doServico?.previstaPara, bruto: x.centavos, comissao: 0, repasse: x.centavos, custo: 0, liquido: x.centavos, minutos: 0, motivo: x.motivo,
    }] : [];
  });
  return [...lista, ...ajustes].sort((x, y) => y.data.localeCompare(x.data));
}

export function somar(g: Ganho[]) {
  const s = { bruto: 0, comissao: 0, repasse: 0, custo: 0, liquido: 0, minutos: 0 };
  for (const x of g) for (const k of Object.keys(s) as (keyof typeof s)[]) s[k] += x[k];
  return { ...s, porHora: s.minutos ? Math.round(s.liquido / (s.minutos / 60)) : 0 };
}
