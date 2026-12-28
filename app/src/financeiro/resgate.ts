import { ErroApp } from '@/dominio/erro';
import type { EstadoResgate, Financeiro, Lancamento, RegrasDoResgate, Resgate } from './tipos';

export const lancar = (f: Financeiro, l: Lancamento) => {
  if (!f.livro.some((x) => x.origem === l.origem)) f.livro.push(l);
};
export const disponivelDe = (f: Financeiro, parceiroId: string) => f.livro.filter((x) => x.parceiroId === parceiroId).reduce((s, x) => s + x.centavos, 0);
const aberto = (r: Resgate) => r.estado === 'processando' || r.estado === 'verificar';
export const emResgateDe = (f: Financeiro, parceiroId: string) => f.resgates.filter((r) => r.parceiroId === parceiroId && aberto(r)).reduce((s, r) => s + r.total, 0);

/** Quanto sai do saldo e quanto chega. A tarifa ou sai do valor, ou é cobrada por fora. */
export const contaDoResgate = (centavos: number, r: Pick<RegrasDoResgate, 'tarifa' | 'tarifaPorFora'>) =>
  r.tarifaPorFora ? { recebe: centavos, total: centavos + r.tarifa } : { recebe: centavos - r.tarifa, total: centavos };

/** O maior valor que cabe no saldo e nas regras. */
export const maximoDoResgate = (saldo: number, r: RegrasDoResgate) => Math.max(0, Math.min(r.tarifaPorFora ? saldo - r.tarifa : saldo, r.maximo ?? Infinity));

export type Impedimento = 'vazio' | 'minimo' | 'maximo' | 'saldo' | 'tarifa';
export function impedimentoDoResgate(centavos: number, saldo: number, r: RegrasDoResgate): Impedimento | null {
  if (!Number.isInteger(centavos) || centavos <= 0) return 'vazio';
  const c = contaDoResgate(centavos, r);
  if (c.total > saldo) return 'saldo';
  if (centavos < r.minimo) return 'minimo';
  if (r.maximo !== null && centavos > r.maximo) return 'maximo';
  return c.recebe <= 0 ? 'tarifa' : null;
}

export function pedirResgate(f: Financeiro, p: { parceiroId: string; chave: string; centavos: number; id: string; agora: string }): Resgate {
  const igual = f.resgates.find((r) => r.chave === p.chave);
  if (igual) {
    if (igual.parceiroId !== p.parceiroId || igual.centavos !== p.centavos) throw new ErroApp('RESGATE_DIFERENTE');
    return igual;
  }
  const destino = f.contas[p.parceiroId];
  if (!f.regras || !destino?.verificada) throw new ErroApp('SEM_CONTA_PARA_RECEBER');
  const motivo = impedimentoDoResgate(p.centavos, disponivelDe(f, p.parceiroId), f.regras);
  if (motivo) throw new ErroApp(motivo === 'saldo' ? 'SALDO_INSUFICIENTE' : 'VALOR_DO_RESGATE');
  const r: Resgate = {
    id: p.id, chave: p.chave, parceiroId: p.parceiroId, centavos: p.centavos, tarifa: f.regras.tarifa, ...contaDoResgate(p.centavos, f.regras),
    destino, protocolo: `R-${String(1001 + f.resgates.length)}`, estado: 'processando', criadoEm: p.agora, mudouEm: p.agora,
  };
  f.resgates.push(r);
  lancar(f, { origem: `resgate:${r.id}`, parceiroId: r.parceiroId, pedidoId: null, tipo: 'resgate', centavos: -r.total, em: p.agora, texto: `Resgate ${r.protocolo}` });
  return r;
}

/** Resposta do provedor. Estado definitivo não muda mais e a devolução entra uma vez só. */
export function responderResgate(f: Financeiro, id: string, estado: EstadoResgate, agora: string): Resgate {
  const r = f.resgates.find((x) => x.id === id);
  if (!r) throw new ErroApp('NAO_ENCONTRADO');
  if (!aberto(r) || r.estado === estado) return r;
  r.estado = estado;
  r.mudouEm = agora;
  if (estado === 'falhou') lancar(f, { origem: `volta:${r.id}`, parceiroId: r.parceiroId, pedidoId: null, tipo: 'volta', centavos: r.total, em: agora, texto: `Resgate ${r.protocolo} não saiu` });
  return r;
}
