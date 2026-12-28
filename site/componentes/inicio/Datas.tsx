'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { diaCurto, diasDisponiveis, horaCurta, nomeDoDia, type Dia } from '@/dominio/agenda';
import type { Horario } from '@/dominio/tipos';
import { useRascunho } from '~/estado/rascunho';
import { Icone } from '../Icone';

/** Os dias de atendimento. O horário só fica guardado para o pedido; quem confere se cabe é a etapa de horário. */
export function Datas() {
  const router = useRouter();
  const [dias, setDias] = useState<Dia[] | null>(null);
  const [qual, setQual] = useState(0);
  const [hora, setHora] = useState<Horario | null>(null);
  const fita = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const d = diasDisponiveis([], 60, new Date(), 14);
    setDias(d);
    setQual(Math.max(0, d.findIndex((x) => x.janelas.length)));
  }, []);
  const andar = (lado: number) => fita.current?.scrollBy({ left: lado * fita.current.clientWidth * 0.8, behavior: 'smooth' });
  const seguir = () => {
    useRascunho.setState({ desejo: hora ?? dias?.[qual]?.janelas[0] ?? null });
    router.push('/agendar');
  };
  const dia = dias?.[qual];
  return (
    <section className="datas" aria-label="Escolher o dia da visita">
      <div className="datas-topo">
        <h2>{dia ? `${nomeDoDia(dia.data, new Date())}${hora ? `, ${horaCurta(hora.inicio)}` : ''}` : 'Escolha o dia'}</h2>
        <button className="redondo claro" onClick={() => andar(-1)} aria-label="Dias anteriores"><Icone nome="esquerda" /></button>
        <button className="redondo claro" onClick={() => andar(1)} aria-label="Próximos dias"><Icone nome="direita" /></button>
      </div>
      <div className="fita" ref={fita}>
        {(dias ?? Array.from({ length: 14 }, () => null)).map((d, i) => {
          const c = d && diaCurto(d.data);
          return (
            <button key={d?.data ?? i} disabled={!d?.janelas.length} aria-pressed={!!d && i === qual} aria-label={d ? nomeDoDia(d.data, new Date()) : undefined} onClick={() => { setQual(i); setHora(null); }}>
              <b>{c?.dia ?? ' '}</b><span>{c?.semana ?? ' '}</span>
            </button>
          );
        })}
      </div>
      <div className="datas-pe">
        <div className="horas" role="group" aria-label="Horários de chegada">
          {(dia?.janelas ?? []).map((j) => (
            <button key={j.inicio} aria-pressed={hora?.inicio === j.inicio} onClick={() => setHora(j)}>{horaCurta(j.inicio)}</button>
          ))}
        </div>
        <button className="botao" onClick={seguir}>Agendar visita</button>
      </div>
    </section>
  );
}
