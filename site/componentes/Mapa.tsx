import type { ReactNode } from 'react';
import { desenho } from '@/parceiros/dados/mapa-natal';
import { mundo } from '@/parceiros/dados/bairros';

/** Natal desenhada em tons de cinza. `foco` aproxima um ponto do centro. */
export function Mapa({ foco, zoom = 1, children, rotulo }: { foco?: { x: number; y: number } | null; zoom?: number; children?: ReactNode; rotulo: string }) {
  const { largura: l, altura: a } = mundo;
  const f = foco ?? { x: 690, y: 560 };
  return (
    <figure className="mapa">
      <svg viewBox={`0 0 ${l} ${a}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={rotulo}>
        <g className="mapa-tudo" style={{ transform: `translate(${l / 2}px, ${a / 2}px) scale(${zoom}) translate(${-f.x}px, ${-f.y}px)` }}>
          <path d={desenho.terra} fill="#e4e3ea" />
          <path d={desenho.verde} fill="#d5dbd9" />
          <path d={desenho.areia} fill="#f4f3f6" />
          <path d={desenho.agua} fill="#c3cbd2" fillRule="evenodd" />
          <path d={desenho.viasLeves} stroke="#f6f5f9" strokeWidth={1.4} fill="none" />
          <path d={desenho.vias} stroke="#fbfbfd" strokeWidth={2.8} strokeLinejoin="round" fill="none" />
          <path d={desenho.rodovias} stroke="#fff" strokeWidth={4.2} strokeLinejoin="round" fill="none" />
          {children}
        </g>
      </svg>
      <figcaption>© OpenStreetMap</figcaption>
    </figure>
  );
}
