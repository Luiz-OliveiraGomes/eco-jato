'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { diaCurto, nomeDoDia, type Dia } from '@/dominio/agenda';
import { Icone } from './Icone';

/** A fila de dias. As setas andam uma tela por vez e apagam quando não há mais dias daquele lado. */
export function useFita(escolhido?: string) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pontas, setPontas] = useState({ inicio: true, fim: false, meio: 0 });
  const medir = useCallback(() => {
    const f = ref.current;
    if (!f) return;
    const novas = { inicio: f.scrollLeft < 4, fim: f.scrollLeft + f.clientWidth > f.scrollWidth - 4, meio: Math.floor(((f.scrollLeft + f.clientWidth / 2) / f.scrollWidth) * f.children.length) };
    setPontas((p) => (p.inicio === novas.inicio && p.fim === novas.fim && p.meio === novas.meio ? p : novas));
  }, []);
  useEffect(() => {
    const f = ref.current, b = f?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (f && b) {
      const c = f.getBoundingClientRect(), d = b.getBoundingClientRect();
      if (d.left < c.left - 1 || d.right > c.right + 1) f.scrollBy({ left: d.left - c.left - (c.width - d.width) / 2, behavior: 'smooth' });
    }
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [escolhido, medir]);
  const andar = (lado: 1 | -1) => ref.current?.scrollBy({ left: lado * ref.current.clientWidth, behavior: 'smooth' });
  return { ref, pontas, medir, andar };
}
type Controle = ReturnType<typeof useFita>;

const mes = (data: string, tamanho: 'short' | 'long') => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', { month: tamanho }).replace('.', '');
export function Setas({ fita, dias }: { fita: Controle; dias: Dia[] | null }) {
  const visivel = dias?.[Math.min(fita.pontas.meio, dias.length - 1)];
  return (
    <span className="setas">
      {visivel && <span className="mes">{mes(visivel.data, 'long')}</span>}
      <button type="button" className="redondo claro" disabled={fita.pontas.inicio} onClick={() => fita.andar(-1)} aria-label="Dias anteriores"><Icone nome="esquerda" /></button>
      <button type="button" className="redondo claro" disabled={fita.pontas.fim} onClick={() => fita.andar(1)} aria-label="Próximos dias"><Icone nome="direita" /></button>
    </span>
  );
}

/** Sem os dias ainda, guarda o lugar. O dia 1 leva o nome do mês. */
export function Fita({ fita, dias, escolhido, aoEscolher }: { fita: Controle; dias: Dia[] | null; escolhido?: string; aoEscolher: (data: string) => void }) {
  const { ref, medir } = fita;
  return (
    <div className="fita" ref={ref} onScroll={medir}>
      {dias ? dias.map((d) => {
        const c = diaCurto(d.data);
        return (
          <button key={d.data} type="button" data-mes={Number(c.dia) === 1 ? mes(d.data, 'short') : undefined} disabled={!d.janelas.length} aria-pressed={d.data === escolhido} aria-label={nomeDoDia(d.data, new Date())} onClick={() => aoEscolher(d.data)}>
            <b>{c.dia}</b><span>{c.semana}</span>
          </button>
        );
      }) : Array.from({ length: 14 }, (_, i) => <button key={i} type="button" disabled><b>{'\u00a0'}</b><span>{'\u00a0'}</span></button>)}
    </div>
  );
}
