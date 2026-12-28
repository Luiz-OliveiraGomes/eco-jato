import { Node, Path, Rect } from '@motion-canvas/2d';

/** Mesmas cores de app/src/ui/tema.ts */
export const claro = {
  etiqueta: '#EDE4D5', costura: '#007678', estofado: '#54D6CF', sombra: '#2FB0AD', traco: '#09292B',
  agua: '#007678', mancha: '#7A4B00', pano: '#FFFFFF', panoSombra: '#DDD8CC', selo: '#007678', noSelo: '#FFFFFF',
};
export type Cores = typeof claro;
export const escuro: Cores = {
  etiqueta: '#184548', costura: '#54D6CF', estofado: '#54D6CF', sombra: '#2FB0AD', traco: '#F1F6F5',
  agua: '#E3FBF9', mancha: '#F2C98A', pano: '#F1F6F5', panoSombra: '#A9C4C4', selo: '#54D6CF', noSelo: '#09292B',
};

/** O sofá do app, na mesma grade de 160 por 100. */
export function sofa(c: Cores, lugares = 3) {
  const t = { stroke: c.traco, lineWidth: 3 };
  const no = new Node({});
  const caixa = (x: number, y: number, w: number, h: number, r: number, fill: string) =>
    no.add(new Rect({ x: x + w / 2 - 80, y: y + h / 2 - 58, width: w, height: h, radius: r, fill, ...t }));
  for (const x of [27, 128]) no.add(new Rect({ x: x - 80, y: 90 - 58, width: 5, height: 10, radius: 2.5, fill: c.traco }));
  caixa(21, 22, 118, 52, 9, c.sombra);
  const passo = 98 / lugares;
  for (let i = 0; i < lugares; i++) caixa(32 + i * passo, 27, passo - 2, 33, 6, c.estofado);
  caixa(29, 66, 102, 20, 3, c.sombra);
  for (let i = 0; i < lugares; i++) caixa(32 + i * passo, 56, passo - 2, 16, 5, c.estofado);
  caixa(16, 44, 15, 44, 7, c.estofado);
  caixa(129, 44, 15, 44, 7, c.estofado);
  return no;
}

export const nodoa = 'M-13 0q5-8 13-4 9-3 8 5 3 7-6 7-9 4-13-1-7-2-2-7z';
export const mancha = (c: Cores) => new Path({ data: nodoa, fill: c.mancha });
