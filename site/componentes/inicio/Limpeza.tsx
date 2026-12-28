'use client';
import { useEffect, useRef } from 'react';

/** O vídeo limpa o sofá em 5 s; daí em diante repete só a névoa. */
const VOLTA = 5, FIM = 8.96;
const pontos = [{ nome: 'Assento', x: 0.3776, y: 0.5186, t: 1.9 }, { nome: 'Encosto', x: 0.4975, y: 0.3878, t: 2.5 }, { nome: 'Braço', x: 0.7737, y: 0.4091, t: 3.7 }];
const COLUNAS = 15, LINHAS = 4, TOTAL = COLUNAS * LINHAS;

export function Limpeza() {
  const video = useRef<HTMLVideoElement>(null), palco = useRef<HTMLDivElement>(null), numero = useRef<HTMLSpanElement>(null), pontosDoCartao = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const v = video.current, caixa = palco.current;
    if (!v || !caixa) return;
    let quadro = 0, antes = -1;
    const mostrar = (t: number) => {
      const parte = Math.max(0, Math.min(1, (t - 0.55) / 3.6)), pct = Math.round(parte * 100);
      if (pct === antes) return;
      antes = pct;
      if (numero.current) numero.current.textContent = String(pct);
      const cheios = Math.round(parte * TOTAL);
      [...(pontosDoCartao.current?.children ?? [])].forEach((e, i) => e.classList.toggle('sim', (i % COLUNAS) * LINHAS + Math.floor(i / COLUNAS) < cheios));
      caixa.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => e.classList.toggle('limpo', t >= Number(e.dataset.t)));
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return mostrar(FIM);
    const girar = () => {
      if (v.currentTime >= FIM) v.currentTime = VOLTA;
      mostrar(v.currentTime);
      quadro = requestAnimationFrame(girar);
    };
    // Fora da tela, o vídeo descansa.
    const olho = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(quadro);
      if (e.isIntersecting) { v.play().catch(() => mostrar(FIM)); girar(); } else v.pause();
    });
    olho.observe(caixa);
    return () => { olho.disconnect(); cancelAnimationFrame(quadro); };
  }, []);
  return (
    <div className="limpeza" ref={palco}>
      <picture className="parado"><img src="/limpeza-fim.webp" alt="" width={1440} height={960} /></picture>
      <video ref={video} muted playsInline preload="auto" poster="/limpeza-inicio.webp" width={1440} height={960} aria-label="Vapor atravessa um sofá manchado e deixa o tecido limpo">
        <source src="/limpeza-celular.mp4" type="video/mp4" media="(max-width: 860px)" />
        <source src="/limpeza.mp4" type="video/mp4" />
      </video>
      {pontos.map((p) => (
        <span key={p.nome} className="ponto" data-t={p.t} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} aria-hidden><i /><b>{p.nome}</b></span>
      ))}
      <div className="medidor" aria-hidden>
        <p>Limpeza</p>
        <strong><span ref={numero}>0</span>%</strong>
        <div ref={pontosDoCartao} className="matriz">{Array.from({ length: TOTAL }, (_, i) => <i key={i} />)}</div>
      </div>
    </div>
  );
}
