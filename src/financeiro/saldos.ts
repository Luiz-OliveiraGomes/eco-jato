import type { Pedido } from '@/dominio/tipos';
import { condicoesAtuais, somar, type Ganho } from '@/parceiros/dominio/ganhos';
import type { Mundo } from '@/parceiros/dominio/tipos';
import { disponivelDe, emResgateDe } from './resgate';
import type { Cobranca, ContaParaReceber, Financeiro, Lancamento, RegrasDoResgate, Resgate } from './tipos';

export type Saldos = { disponivel: number; aReceber: number; previsto: number; emAnalise: number; emResgate: number };
export type Carteira = { saldos: Saldos; conta: ContaParaReceber | null; regras: RegrasDoResgate | null; resgates: Resgate[]; livro: Lancamento[] };

export function carteiraDe(parceiroId: string, ganhos: Ganho[], f: Financeiro): Carteira {
  const de = (estado: Ganho['estado']) => somar(ganhos.filter((g) => g.estado === estado)).repasse;
  return {
    saldos: { disponivel: disponivelDe(f, parceiroId), aReceber: de('a_receber'), previsto: de('previsto'), emAnalise: de('retido'), emResgate: emResgateDe(f, parceiroId) },
    conta: f.contas[parceiroId] ?? null, regras: f.regras,
    resgates: f.resgates.filter((r) => r.parceiroId === parceiroId).reverse(),
    livro: f.livro.filter((l) => l.parceiroId === parceiroId).reverse(),
  };
}

/** Por que um valor ainda não pode ser sacado e o que falta. */
export function porQueEspera(g: Pick<Ganho, 'estado' | 'feito' | 'previstaPara' | 'motivo'>): { motivo: string; proxima: string } | null {
  if (g.estado === 'retido') return { motivo: 'Em revisão', proxima: 'A gestão decide e avisa aqui' };
  if (g.estado === 'a_receber') return g.previstaPara !== undefined ? { motivo: 'O cliente pagou', proxima: 'Falta o pagamento ser liberado' } : { motivo: 'Visita não realizada', proxima: 'A gestão libera a ida' };
  if (g.estado === 'previsto') return g.feito ? { motivo: 'O cliente ainda não pagou', proxima: 'A Eco Jato acompanha a cobrança' } : { motivo: 'Serviço ainda não feito', proxima: 'O valor anda depois da visita' };
  return null;
}

export type Recebivel = { pedido: Pedido; cobranca: Cobranca; parceiro: boolean };
export type Divergencia = { id: string; titulo: string; apoio: string; centavos: number; rota: string | null };
export type ContaEcoJato = {
  proprias: { recebido: number; aberto: number };
  comissao: { recebido: number; aberto: number };
  parceiros: { recebido: number; aberto: number; disponivel: number; emResgate: number; enviado: number };
  tarifas: number;
  /** O que é da empresa depois das tarifas. Não inclui dinheiro de parceiro. */
  daEmpresa: number;
  recebiveis: Recebivel[];
  divergencias: Divergencia[];
};
const abertas: Cobranca['estado'][] = ['aguardando', 'processando', 'falhou', 'vencida'];

/** Separa o que é da empresa do que só passa por ela. */
export function contaEcoJato(b: Mundo): ContaEcoJato {
  const f = b.financeiro;
  const r: ContaEcoJato = {
    proprias: { recebido: 0, aberto: 0 }, comissao: { recebido: 0, aberto: 0 }, parceiros: { recebido: 0, aberto: 0, disponivel: 0, emResgate: 0, enviado: 0 },
    tarifas: 0, daEmpresa: 0, recebiveis: [], divergencias: [],
  };
  for (const pedido of b.pedidos) {
    const c = f.cobrancas[pedido.id];
    if (!c) continue;
    const a = b.rede.atribuicoes[pedido.id];
    const conta = a?.parceiroId ? condicoesAtuais(pedido, a) : null;
    const onde = abertas.includes(c.estado) ? 'aberto' : c.estado === 'recebida' ? 'recebido' : null;
    if (onde) {
      const valor = c.centavos - c.devolvido;
      if (conta) {
        r.parceiros[onde] += conta.repasse;
        r.comissao[onde] += valor - conta.repasse;
      } else r.proprias[onde] += valor;
      if (onde === 'recebido') r.tarifas += c.tarifa;
    }
    if (abertas.includes(c.estado) || (c.estado === 'recebida' && !c.liberadaEm)) r.recebiveis.push({ pedido, cobranca: c, parceiro: !!conta });
    const rota = conta ? `/gestao/parceiros/servico/${pedido.id}` : `/gestao/${pedido.id}`;
    if (c.estado === 'contestada') r.divergencias.push({ id: c.id, titulo: 'Pagamento contestado', apoio: pedido.numero, centavos: c.centavos, rota });
    if (c.estado === 'falhou' || c.estado === 'vencida') r.divergencias.push({ id: c.id, titulo: c.estado === 'falhou' ? 'Pagamento não passou' : 'Cobrança vencida', apoio: pedido.numero, centavos: c.centavos, rota });
    if (c.devolvido) r.divergencias.push({ id: `${c.id}-d`, titulo: 'Valor devolvido ao cliente', apoio: pedido.numero, centavos: c.devolvido, rota });
  }
  for (const x of b.rede.ocorrencias) {
    if (x.tipo === 'repasse' && !x.decisao) r.divergencias.push({ id: x.id, titulo: 'Parceiro contestou o valor', apoio: b.pedidos.find((p) => p.id === x.pedidoId)?.numero ?? '', centavos: 0, rota: `/gestao/parceiros/servico/${x.pedidoId}` });
  }
  r.parceiros.disponivel = f.livro.reduce((s, l) => s + l.centavos, 0);
  for (const x of f.resgates) {
    if (x.estado === 'enviado') r.parceiros.enviado += x.total;
    if (x.estado === 'processando' || x.estado === 'verificar') r.parceiros.emResgate += x.total;
    if (x.estado === 'verificar') r.divergencias.push({ id: x.id, titulo: 'Resgate sem resposta do banco', apoio: x.protocolo, centavos: x.total, rota: null });
  }
  r.daEmpresa = r.proprias.recebido + r.comissao.recebido - r.tarifas;
  return r;
}
