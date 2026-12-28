'use client';
import { useEffect, useRef } from 'react';

export function AntesDepois() {
  const caixa = useRef<HTMLDivElement>(null), barra = useRef<HTMLInputElement>(null);
  const mover = (v: number) => {
    const c = caixa.current;
    if (!c) return;
    c.querySelector<HTMLElement>('.sujo')!.style.clipPath = `inset(0 0 0 ${v}%)`;
    c.querySelector<HTMLElement>('.risco')!.style.transform = `translateX(${(v / 100) * c.clientWidth}px)`;
  };
  useEffect(() => {
    const c = caixa.current, b = barra.current;
    if (!c || !b) return;
    let quadro = 0, tocou = false;
    const parar = () => { tocou = true; cancelAnimationFrame(quadro); };
    const ajustar = () => mover(Number(b.value));
    ajustar();
    // Na primeira vez que aparece, a barra anda sozinha para mostrar que se mexe.
    const olho = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || tocou) return;
      olho.disconnect();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const inicio = performance.now();
      const passo = (agora: number) => {
        const t = Math.min(1, (agora - inicio) / 1900), s = 1 - Math.pow(1 - t, 4);
        b.value = String(12 + 44 * s);
        ajustar();
        if (t < 1 && !tocou) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    }, { threshold: 0.45 });
    olho.observe(c);
    b.addEventListener('pointerdown', parar);
    b.addEventListener('keydown', parar);
    window.addEventListener('resize', ajustar);
    return () => { olho.disconnect(); parar(); window.removeEventListener('resize', ajustar); };
  }, []);
  return (
    <div className="comparar" ref={caixa}>
      <img className="limpo" src="/pecas/sofa-limpo.webp" width={1500} height={1000} loading="lazy" alt="Sofá cinza com o tecido limpo" />
      <img className="sujo" src="/pecas/sofa-sujo.webp" width={1500} height={1000} loading="lazy" alt="O mesmo sofá, com manchas" />
      <span className="risco" aria-hidden><i /></span>
      <input ref={barra} type="range" min={0} max={100} step={0.1} defaultValue={56} aria-label="Comparar o sofá limpo e manchado" onInput={(e) => mover(Number(e.currentTarget.value))} />
    </div>
  );
}
