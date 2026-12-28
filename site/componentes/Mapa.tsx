'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { desenho } from '@/parceiros/dados/mapa-natal';
import { mundo } from '@/parceiros/dados/bairros';
import { Icone } from './Icone';

const { largura: L, altura: A } = mundo;
const centro = { x: 690, y: 560 };
const maior = 6;
type Vista = { x: number; y: number; z: number };
const escrever = (v: Vista) => `translate(${L / 2}px, ${A / 2}px) scale(${v.z}) translate(${-v.x}px, ${-v.y}px)`;
const entre = (n: number, a: number, b: number) => Math.min(Math.max(n, a), b);

const fundo = (
  <>
    <path d={desenho.terra} fill="#e4e3ea" />
    <path d={desenho.verde} fill="#d5dbd9" />
    <path d={desenho.areia} fill="#f4f3f6" />
    <path d={desenho.agua} fill="#c3cbd2" fillRule="evenodd" />
    <path d={desenho.viasLeves} stroke="#f6f5f9" strokeWidth={1.4} fill="none" />
    <path d={desenho.vias} stroke="#fbfbfd" strokeWidth={2.8} strokeLinejoin="round" fill="none" />
    <path d={desenho.rodovias} stroke="#fff" strokeWidth={4.2} strokeLinejoin="round" fill="none" />
  </>
);

/**
 * Natal em tons de cinza. Arrasta, aproxima com pinça, botões ou Ctrl e roda; a roda sozinha segue rolando a página.
 * O gesto escreve direto no desenho; só a aproximação final passa pelo React, para reagrupar as marcas.
 */
export function Mapa({ foco, zoom = 1, children, rotulo }: { foco?: { x: number; y: number } | null; zoom?: number; children?: (zoom: number) => ReactNode; rotulo: string }) {
  const fx = foco?.x ?? centro.x, fy = foco?.y ?? centro.y;
  const [inicial] = useState<Vista>({ x: fx, y: fy, z: zoom });
  const [z, setZ] = useState(zoom);
  const svg = useRef<SVGSVGElement>(null);
  const tudo = useRef<SVGGElement>(null);
  const vista = useRef<Vista>(inicial);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef({ andou: false, vx: 0, vy: 0, quando: 0 });

  /** Quantos pixels da tela cabem em uma unidade do desenho, sem aproximação. */
  const escala = () => { const c = svg.current!.getBoundingClientRect(); return { c, k: Math.max(c.width / L, c.height / A) }; };
  const ir = useCallback((v: Vista, como: 'solto' | 'suave' | 'inercia') => {
    const g = tudo.current;
    if (!g || !svg.current) return;
    const { c, k } = escala();
    const n = entre(v.z, 1, maior), mx = Math.min(c.width / (2 * k * n), L / 2), my = Math.min(c.height / (2 * k * n), A / 2);
    vista.current = { x: entre(v.x, mx, L - mx), y: entre(v.y, my, A - my), z: n };
    g.style.transition = como === 'solto' ? 'none' : como === 'inercia' ? 'transform 0.6s cubic-bezier(0.23, 1, 0.32, 1)' : '';
    g.style.transform = escrever(vista.current);
    svg.current.style.setProperty('--z', String(n));
  }, []);
  const mudarZoom = (n: number) => { ir({ ...vista.current, z: n }, 'suave'); setZ(vista.current.z); };

  useEffect(() => { ir({ x: fx, y: fy, z: zoom }, 'suave'); setZ(vista.current.z); }, [fx, fy, zoom, ir]);

  /** Aproxima sem tirar do lugar o ponto que está sob o dedo ou o cursor. */
  const aproximarEm = useCallback((n: number, px: number, py: number) => {
    const { c, k } = escala(), v = vista.current, novo = entre(n, 1, maior);
    const dx = (px - c.left - c.width / 2) / k, dy = (py - c.top - c.height / 2) / k;
    ir({ x: v.x + dx / v.z - dx / novo, y: v.y + dy / v.z - dy / novo, z: novo }, 'solto');
  }, [ir]);
  useEffect(() => {
    const s = svg.current;
    if (!s) return;
    let depois = 0;
    const roda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      aproximarEm(vista.current.z * Math.exp(-e.deltaY / 300), e.clientX, e.clientY);
      clearTimeout(depois);
      depois = window.setTimeout(() => setZ(vista.current.z), 140);
    };
    s.addEventListener('wheel', roda, { passive: false });
    return () => { clearTimeout(depois); s.removeEventListener('wheel', roda); };
  }, [aproximarEm]);

  const desceu = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (!dedos.current.size) {
      // Pega o mapa no meio do movimento, onde ele estiver.
      const m = new DOMMatrix(getComputedStyle(tudo.current!).transform);
      if (m.a) ir({ z: m.a, x: (L / 2 - m.e) / m.a, y: (A / 2 - m.f) / m.a }, 'solto');
      gesto.current = { andou: false, vx: 0, vy: 0, quando: e.timeStamp };
    }
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const mexeu = (e: React.PointerEvent) => {
    const antes = dedos.current.get(e.pointerId), g = gesto.current;
    if (!antes) return;
    const dx = e.clientX - antes.x, dy = e.clientY - antes.y;
    if (!g.andou) {
      if (dedos.current.size < 2 && Math.hypot(dx, dy) < 6) return;
      g.andou = true;
      svg.current!.dataset.pego = '';
    }
    if (!svg.current!.hasPointerCapture(e.pointerId)) svg.current!.setPointerCapture(e.pointerId);
    const { k } = escala(), v = vista.current, outro = [...dedos.current].find(([id]) => id !== e.pointerId)?.[1];
    if (outro) {
      const era = Math.hypot(antes.x - outro.x, antes.y - outro.y), agora = Math.hypot(e.clientX - outro.x, e.clientY - outro.y);
      ir({ ...v, x: v.x - dx / 2 / (k * v.z), y: v.y - dy / 2 / (k * v.z) }, 'solto');
      if (era > 0) aproximarEm(v.z * (agora / era), (e.clientX + outro.x) / 2, (e.clientY + outro.y) / 2);
    } else {
      ir({ ...v, x: v.x - dx / (k * v.z), y: v.y - dy / (k * v.z) }, 'solto');
      const t = Math.max(1, e.timeStamp - g.quando);
      g.vx = g.vx * 0.4 + (dx / t) * 0.6; g.vy = g.vy * 0.4 + (dy / t) * 0.6; g.quando = e.timeStamp;
    }
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const soltou = (e: React.PointerEvent) => {
    if (!dedos.current.delete(e.pointerId)) return;
    const g = gesto.current;
    if (dedos.current.size) { g.vx = g.vy = 0; return; }
    delete svg.current!.dataset.pego;
    if (!g.andou) return;
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches || e.timeStamp - g.quando > 80;
    const { k } = escala(), v = vista.current;
    if (!calmo) ir({ ...v, x: v.x - (g.vx * 170) / (k * v.z), y: v.y - (g.vy * 170) / (k * v.z) }, 'inercia');
    setZ(v.z);
  };
  const setas: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const tecla = (e: React.KeyboardEvent) => {
    const d = setas[e.key], v = vista.current;
    if (d) { e.preventDefault(); ir({ ...v, x: v.x + (d[0] * 90) / v.z, y: v.y + (d[1] * 90) / v.z }, 'inercia'); }
    if (e.key === '+' || e.key === '=') mudarZoom(v.z * 1.5);
    if (e.key === '-') mudarZoom(v.z / 1.5);
  };
  return (
    <figure className="mapa">
      <svg
        ref={svg} viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="xMidYMid slice" role="application" aria-label={`${rotulo}. Setas movem, mais e menos aproximam.`} tabIndex={0} style={{ '--z': inicial.z } as React.CSSProperties}
        onPointerDown={desceu} onPointerMove={mexeu} onPointerUp={soltou} onPointerCancel={soltou} onKeyDown={tecla}
        onClickCapture={(e) => { if (gesto.current.andou) e.stopPropagation(); }}
        onDoubleClick={(e) => { aproximarEm(vista.current.z * 1.6, e.clientX, e.clientY); setZ(vista.current.z); }}>
        <g ref={tudo} className="mapa-tudo" style={{ transform: escrever(inicial) }}>{fundo}{children?.(z)}</g>
      </svg>
      <div className="mapa-botoes">
        <button type="button" className="redondo claro" aria-label="Aproximar" disabled={z >= maior} onClick={() => mudarZoom(vista.current.z * 1.5)}><Icone nome="mais" /></button>
        <button type="button" className="redondo claro" aria-label="Afastar" disabled={z <= 1} onClick={() => mudarZoom(vista.current.z / 1.5)}><Icone nome="menos" /></button>
      </div>
      <figcaption>© OpenStreetMap</figcaption>
    </figure>
  );
}
