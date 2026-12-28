import type { Pedido } from '@/dominio/tipos';
import type { Atribuicao, Mundo } from '@/parceiros/dominio/tipos';
import { condicoesAtuais, repasseDaVisita } from '@/parceiros/dominio/ganhos';
import { lancar } from './resgate';
import type { Cobranca, EstadoCobranca, Financeiro, Meio } from './tipos';

/**
 * Divide o que o cliente pagou. A base da comissão é decisão da empresa: hoje o app
 * combina com o parceiro uma parte do valor cheio, e a tarifa do provedor sai da Eco Jato.
 */
export function dividir(bruto: number, comissaoPct: number, tarifa: number, base: 'bruto' | 'liquido' = 'bruto') {
  const sobre = base === 'bruto' ? bruto : bruto - tarifa;
  const comissao = Math.round((sobre * comissaoPct) / 100);
  const parceiro = sobre - comissao;
  return { parceiro, ecoJato: bruto - tarifa - parceiro, tarifa };
}

const emRevisao = (b: Mundo, pedidoId: string) => b.rede.ocorrencias.some((o) => o.pedidoId === pedidoId && !o.decisao && o.tipo !== 'duvida');
const devePagar = (p: Pedido, a: Atribuicao | undefined) => p.situacao === 'concluido' && p.valor.tipo === 'definido' && !a?.pago;

/** Banco de antes do financeiro: serviço antigo não ganha cobrança inventada. */
export function comFinanceiro(b: Mundo, novo: () => Financeiro): Mundo {
  if (b.financeiro) return b;
  const anteriores = b.pedidos.filter((p) => p.situacao === 'concluido' && (!b.rede.atribuicoes[p.id] || b.rede.atribuicoes[p.id].pago)).map((p) => p.id);
  return { ...b, financeiro: { ...novo(), anteriores } };
}

/** Põe em dia o que decorre dos fatos. Pode rodar quantas vezes for: nada entra duas vezes. */
export function acertar(b: Mundo, agora: string) {
  const f = b.financeiro;
  for (const p of b.pedidos) {
    const a = b.rede.atribuicoes[p.id];
    if (!f.cobrancas[p.id] && !f.anteriores.includes(p.id) && devePagar(p, a) && p.valor.tipo === 'definido') {
      f.cobrancas[p.id] = {
        id: `cob-${p.id}`, pedidoId: p.id, centavos: p.valor.centavos, estado: 'aguardando', meio: null, tarifa: 0,
        criadaEm: agora, recebidaEm: null, liberadaEm: null, previstaPara: null, devolvido: 0,
      };
    }
    const c = f.cobrancas[p.id];
    const conta = a?.parceiroId && condicoesAtuais(p, a);
    if (conta && c?.estado === 'recebida' && c.liberadaEm && !emRevisao(b, p.id)) {
      lancar(f, { origem: `repasse:${p.id}`, parceiroId: a.parceiroId!, pedidoId: p.id, tipo: 'repasse', centavos: conta.repasse, em: agora, texto: `Pedido ${p.numero}` });
    }
  }
  // Ajuste acompanha o repasse; depois dele, entra na hora como lançamento próprio.
  for (const x of b.rede.ajustes) {
    if (b.rede.atribuicoes[x.pedidoId]?.pago || f.livro.some((l) => l.origem === `repasse:${x.pedidoId}`)) {
      lancar(f, { origem: `ajuste:${x.id}`, parceiroId: x.parceiroId, pedidoId: x.pedidoId, tipo: 'ajuste', centavos: x.centavos, em: agora, texto: x.motivo });
    }
  }
}

/** Visita não realizada: quem paga a ida é a Eco Jato, sem cobrança do cliente. */
export const liberarIda = (b: Mundo, p: Pedido, parceiroId: string, agora: string) =>
  lancar(b.financeiro, { origem: `repasse:${p.id}`, parceiroId, pedidoId: p.id, tipo: 'repasse', centavos: repasseDaVisita, em: agora, texto: `Ida do pedido ${p.numero}` });

export type AvisoDoProvedor =
  | { tipo: 'recebida'; meio: Meio; tarifa: number; previstaPara: string | null }
  | { tipo: 'liberada' }
  | { tipo: 'devolvida'; centavos: number }
  | { tipo: Extract<EstadoCobranca, 'processando' | 'falhou' | 'vencida' | 'contestada'> };
/** Os avisos podem chegar repetidos ou fora de ordem. */
export function avisarCobranca(c: Cobranca, a: AvisoDoProvedor, agora: string) {
  const entrou = !!c.recebidaEm;
  if (a.tipo === 'recebida') {
    if (entrou) return;
    Object.assign(c, { estado: 'recebida', meio: a.meio, tarifa: a.tarifa, previstaPara: a.previstaPara, recebidaEm: agora });
  } else if (a.tipo === 'liberada') {
    c.liberadaEm ??= agora;
  } else if (a.tipo === 'devolvida') {
    if (!entrou) return;
    c.devolvido = Math.min(c.centavos, Math.max(c.devolvido, a.centavos));
    if (c.devolvido === c.centavos) c.estado = 'devolvida';
  } else if (a.tipo === 'contestada') {
    if (entrou && c.estado !== 'devolvida') c.estado = 'contestada';
  } else if (!entrou) c.estado = a.tipo;
}

export type PagamentoDoCliente = { centavos: number | null; estado: EstadoCobranca | 'depois' | 'anterior' | 'cancelado'; meio: Meio | null; em: string | null; devolvido: number; meios: Meio[] };
/** O que o cliente vê: total, situação e recibo. Nada sobre comissão ou repasse. */
export function pagamentoDoCliente(p: Pedido, f: Financeiro): PagamentoDoCliente {
  const c = f.cobrancas[p.id];
  const comum = { centavos: c?.centavos ?? (p.valor.tipo === 'definido' ? p.valor.centavos : null), meio: c?.meio ?? null, em: c?.recebidaEm ?? null, devolvido: c?.devolvido ?? 0, meios: f.meios };
  if (c) return { ...comum, estado: c.estado };
  if (p.situacao === 'cancelado' || p.situacao === 'nao_realizado') return { ...comum, estado: 'cancelado' };
  return { ...comum, estado: f.anteriores.includes(p.id) ? 'anterior' : 'depois' };
}
