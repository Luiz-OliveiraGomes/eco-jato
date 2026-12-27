import type { Pedido } from './tipos';

/** Prazo provisório. A empresa ainda precisa aprovar por quanto tempo guarda fotos. */
export const diasDeFoto = 30;

export function descartarFotosVencidas(pedidos: Pedido[], hoje: string) {
  const apagar: string[] = [];
  const restantes = pedidos.map((p) => {
    const uris = [...p.pecas.flatMap((x) => x.fotos), ...p.execucao.fotos.map((f) => f.foto)].map((f) => f.uri);
    if (hoje <= p.fotosVencemEm || !uris.length) return p;
    apagar.push(...uris);
    return { ...p, pecas: p.pecas.map((x) => ({ ...x, fotos: [] })), execucao: { ...p.execucao, fotos: [] } };
  });
  return { pedidos: restantes, apagar };
}
