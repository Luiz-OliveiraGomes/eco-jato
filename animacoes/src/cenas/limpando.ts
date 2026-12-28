import { Circle, Line, Node, Path, type View2D } from '@motion-canvas/2d';
import { createSignal, easeInOutSine, linear, all, useRandom } from '@motion-canvas/core';
import { sofa, type Cores } from '../desenhos';

/** O bico passa de um lado ao outro. O fim encontra o começo, então repete sem salto. */
export function* limpando(view: View2D, c: Cores) {
  const DURACAO = 2.4;
  const t = createSignal(0);
  const bico = () => -150 * Math.cos(t() * Math.PI * 2);
  const peca = sofa(c);
  peca.scale(2.5);
  peca.y(42);
  view.add(peca);

  const sorte = useRandom(7);
  for (let i = 0; i < 72; i++) {
    const inicio = i / 72;
    const abre = sorte.nextFloat(-44, 44);
    const vida = 0.13;
    // Cada gota nasce onde o bico estava e cai até o assento.
    const idade = () => ((t() - inicio + 1) % 1) / vida;
    const x0 = -150 * Math.cos(inicio * Math.PI * 2);
    view.add(
      new Circle({
        size: sorte.nextFloat(9, 17), fill: c.agua,
        x: () => x0 + abre * Math.min(1, idade()), y: () => -84 + 128 * Math.min(1, idade()) ** 1.15,
        opacity: () => (idade() < 1 ? Math.min(1, idade() * 6) * (1 - idade() ** 4) : 0),
      }),
    );
  }
  const mao = new Node({ x: bico, y: -118, rotation: () => 9 * Math.sin(t() * Math.PI * 2) });
  mao.add([
    new Line({ points: [[0, -10], [4, -46], [34, -96]], radius: 40, stroke: c.traco, lineWidth: 24, lineCap: 'round' }),
    new Line({ points: [[0, -10], [4, -46], [34, -96]], radius: 40, stroke: c.estofado, lineWidth: 12, lineCap: 'round' }),
    new Path({ data: 'M-17 -16Q-17 -22 -11 -22H11Q17 -22 17 -16L40 16Q43 24 34 24H-34Q-43 24 -40 16Z', fill: c.sombra, stroke: c.traco, lineWidth: 6, lineJoin: 'round' }),
  ]);
  view.add(mao);
  yield* all(t(1, DURACAO, linear), peca.y(43.5, DURACAO / 2, easeInOutSine).to(42, DURACAO / 2, easeInOutSine));
}
