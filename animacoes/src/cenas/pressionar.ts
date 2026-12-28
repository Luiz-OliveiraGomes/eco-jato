import { Line, Node, Rect, type View2D } from '@motion-canvas/2d';
import { all, easeInCubic, easeInOutCubic, easeOutCubic, waitFor } from '@motion-canvas/core';
import { mancha, type Cores } from '../desenhos';

/** Ensina o gesto: descer, pressionar, levantar. A mancha clareia, mas não some: o app não promete remoção. */
export function* pressionar(view: View2D, c: Cores) {
  const t = { stroke: c.traco, lineWidth: 7 };
  const assento = new Node({ y: 96 });
  assento.add([
    new Rect({ y: 46, width: 500, height: 110, radius: 26, fill: c.sombra, ...t }),
    new Rect({ y: -10, width: 500, height: 92, radius: 30, fill: c.estofado, ...t }),
    new Line({ points: [[-205, 62], [205, 62]], stroke: c.traco, lineWidth: 4, lineDash: [12, 12], lineCap: 'round' }),
  ]);
  const no = mancha(c);
  no.scale([7.5, 3.6]);
  no.position([18, -14]);
  assento.add(no);
  view.add(assento);

  const pano = new Node({ y: -90 });
  pano.add([
    new Rect({ y: 12, width: 190, height: 52, radius: 16, fill: c.panoSombra, ...t }),
    new Rect({ y: -14, width: 190, height: 52, radius: 16, fill: c.pano, ...t }),
    new Line({ points: [[-62, -14], [62, -14]], stroke: c.panoSombra, lineWidth: 5, lineCap: 'round' }),
  ]);
  view.add(pano);

  yield* waitFor(0.25);
  for (const resta of [0.85, 0.72, 0.62]) {
    yield* pano.y(34, 0.28, easeInCubic);
    yield* all(pano.scale([1.06, 0.8], 0.14, easeOutCubic), pano.y(44, 0.14, easeOutCubic), assento.scale([1.01, 0.95], 0.14, easeOutCubic));
    no.scale([7.5 * resta, 3.6 * resta]);
    no.opacity(resta - 0.12);
    yield* waitFor(0.22);
    yield* all(pano.scale(1, 0.2, easeOutCubic), assento.scale(1, 0.2, easeOutCubic), pano.y(-90, 0.4, easeInOutCubic));
  }
  yield* waitFor(0.5);
  yield* all(no.scale([7.5, 3.6], 0.35), no.opacity(1, 0.35));
}
