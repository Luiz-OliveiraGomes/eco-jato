import { Circle, Line, Node, Rect, type View2D } from '@motion-canvas/2d';
import { all, chain, easeInOutCubic, easeOutBack, easeOutCubic, waitFor } from '@motion-canvas/core';
import { sofa, type Cores } from '../desenhos';

/** A etiqueta do pedido chega, é costurada e recebe o visto. Toca uma vez. */
export function* enviado(view: View2D, c: Cores) {
  const etiqueta = new Node({ y: -70, opacity: 0, rotation: -5 });
  const pano = new Rect({ width: 430, height: 290, radius: 32, fill: c.etiqueta });
  const costura = new Rect({ width: 398, height: 258, radius: 20, stroke: c.costura, lineWidth: 5, lineDash: [17, 13], lineCap: 'round', end: 0 });
  const peca = sofa(c);
  peca.scale(0);
  const selo = new Node({ position: [190, 118], scale: 0 });
  const visto = new Line({ points: [[-17, 1], [-5, 13], [18, -12]], stroke: c.noSelo, lineWidth: 8, lineCap: 'round', lineJoin: 'round', end: 0 });
  selo.add([new Circle({ size: 82, fill: c.selo }), visto]);
  etiqueta.add([pano, costura, peca, selo]);
  view.add(etiqueta);

  yield* all(etiqueta.opacity(1, 0.2), etiqueta.y(0, 0.45, easeOutCubic), etiqueta.rotation(0, 0.6, easeOutCubic), chain(waitFor(0.15), peca.scale(2.35, 0.4, easeOutCubic)));
  yield* costura.end(1, 0.8, easeInOutCubic);
  yield* all(selo.scale(1, 0.28, easeOutBack), chain(waitFor(0.12), visto.end(1, 0.26, easeOutCubic)));
  yield* waitFor(0.2);
}
