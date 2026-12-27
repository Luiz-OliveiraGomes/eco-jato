export type Ponto = { id: string; x: number; y: number };
export type Grupo = { chave: string; ids: string[]; x: number; y: number };

/** Junta marcadores que ficariam um sobre o outro. O escolhido aparece sempre sozinho. */
export function agrupar(pontos: Ponto[], distancia: number, sozinho: string | null): Grupo[] {
  const grupos: Grupo[] = [];
  for (const p of pontos) {
    const perto = p.id !== sozinho && grupos.find((g) => g.ids[0] !== sozinho && Math.hypot(g.x - p.x, g.y - p.y) < distancia);
    if (perto) {
      const n = perto.ids.length;
      perto.x = (perto.x * n + p.x) / (n + 1);
      perto.y = (perto.y * n + p.y) / (n + 1);
      perto.ids.push(p.id);
    } else grupos.push({ chave: p.id, ids: [p.id], x: p.x, y: p.y });
  }
  return grupos;
}
