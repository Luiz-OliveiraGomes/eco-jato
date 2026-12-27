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

const LADO_MAIOR = 1600;

/** Medida para reduzir a foto, ou null se ela já é pequena. Informar um lado só mantém a proporção. */
export function reduzirFoto(largura: number, altura: number): { width: number } | { height: number } | null {
  if (Math.max(largura, altura) <= LADO_MAIOR) return null;
  return largura >= altura ? { width: LADO_MAIOR } : { height: LADO_MAIOR };
}
