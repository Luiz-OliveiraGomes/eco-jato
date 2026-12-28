'use client';
import { useEffect, useRef, useState } from 'react';
import { diaCurto, horaCurta, nomeDoDia, textoDaJanela, type Dia } from '@/dominio/agenda';
import type { Horario } from '@/dominio/tipos';
import { useConsulta } from '~/estado/consulta';
import { Aviso, Espera, Falha } from './Campos';

/** Só aparecem horários em que o serviço inteiro cabe. */
export function Agenda({ buscar, chave, escolhido, aoEscolher, desejo }: { buscar: () => Promise<Dia[]>; chave: string; escolhido: Horario | null; aoEscolher: (h: Horario) => void; desejo?: Horario | null }) {
  const { dados: dias, erro, recarregar } = useConsulta(buscar, chave);
  const [dia, setDia] = useState<string | null>(null);
  const fita = useRef<HTMLDivElement>(null);
  const livres = dias?.filter((d) => d.janelas.length) ?? [];
  const preferido = dia ?? escolhido?.data ?? desejo?.data;
  const aberto = livres.find((d) => d.data === preferido) ?? livres[0];
  const data = aberto?.data;
  useEffect(() => {
    const f = fita.current, b = f?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (f && b) f.scrollTo({ left: b.offsetLeft - f.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' });
  }, [data]);
  if (erro && !dias) return <Falha erro={erro} tentar={recarregar} />;
  if (!dias) return <Espera altura={230} />;
  if (!aberto) return <Aviso tom="atencao">Sem horário nos próximos 14 dias.</Aviso>;
  return (
    <div className="agenda">
      <div className="fita" ref={fita}>
        {dias.map((d) => {
          const c = diaCurto(d.data);
          return <button key={d.data} type="button" disabled={!d.janelas.length} aria-pressed={d.data === data} aria-label={nomeDoDia(d.data, new Date())} onClick={() => setDia(d.data)}><b>{c.dia}</b><span>{c.semana}</span></button>;
        })}
      </div>
      <h3>{nomeDoDia(aberto.data, new Date())}</h3>
      <div className="janelas">
        {aberto.janelas.map((j) => (
          <button key={j.inicio} type="button" aria-pressed={escolhido?.data === j.data && escolhido.inicio === j.inicio} aria-label={`Chegada ${textoDaJanela(j)}`} onClick={() => aoEscolher(j)}>
            <b>{horaCurta(j.inicio)}</b><span>até {horaCurta(j.fim)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
