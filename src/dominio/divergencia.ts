import { ErroApp } from './erro';
import type { Pedido } from './tipos';

export function relatarDivergencia(
  p: Pedido,
  d: { id: string; pecaId: string; opcoes: Record<string, string>; em: string },
): Pedido {
  const aberta = p.divergencia && p.divergencia.estado !== 'resolvida';
  if (p.situacao !== 'no_local' || aberta) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
  return { ...p, divergencia: { ...d, estado: 'aguardando_gestao', resultado: null, centavos: null } };
}

export function decidirDivergencia(
  p: Pedido,
  escolha: { decisao: 'manter' } | { decisao: 'alterar'; centavos: number },
): Pedido {
  if (p.divergencia?.estado !== 'aguardando_gestao') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
  return {
    ...p,
    divergencia:
      escolha.decisao === 'manter'
        ? { ...p.divergencia, estado: 'resolvida', resultado: 'mantida' }
        : { ...p.divergencia, estado: 'aguardando_cliente', centavos: escolha.centavos },
  };
}

export function responderDivergencia(p: Pedido, aceita: boolean): Pedido {
  const d = p.divergencia;
  if (d?.estado !== 'aguardando_cliente' || d.centavos === null) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
  const resolvida = { ...d, estado: 'resolvida' as const, resultado: aceita ? ('aceita' as const) : ('recusada' as const) };
  if (!aceita) return { ...p, divergencia: resolvida };
  return {
    ...p,
    divergencia: resolvida,
    valor: { tipo: 'definido', centavos: d.centavos, origem: 'gestao' },
    pecas: p.pecas.map((x) => (x.id === d.pecaId ? { ...x, opcoes: d.opcoes } : x)),
  };
}
