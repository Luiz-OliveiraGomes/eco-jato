'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { horaCurta, nomeDoDia, type Dia } from '@/dominio/agenda';
import type { Horario } from '@/dominio/tipos';
import { diasDeAtendimento } from '~/estado/pedido';
import { useRascunho } from '~/estado/rascunho';
import { Fita, Setas, useFita } from '../Fita';

/** Os dias de atendimento. O horário só fica guardado para o pedido; quem confere se cabe é a etapa de horário. */
export function Datas() {
  const router = useRouter();
  const [dias, setDias] = useState<Dia[] | null>(null);
  const [qual, setQual] = useState<string>();
  const [hora, setHora] = useState<Horario | null>(null);
  useEffect(() => {
    const d = diasDeAtendimento();
    setDias(d);
    setQual((d.find((x) => x.janelas.length) ?? d[0]).data);
  }, []);
  const dia = dias?.find((d) => d.data === qual);
  const fita = useFita(dia?.data);
  const seguir = () => {
    useRascunho.setState({ desejo: hora ?? dia?.janelas[0] ?? null });
    router.push('/agendar');
  };
  return (
    <section className="datas" aria-label="Escolher o dia da visita">
      <div className="datas-topo">
        <h2>{dia ? `${nomeDoDia(dia.data, new Date())}${hora ? `, ${horaCurta(hora.inicio)}` : ''}` : 'Escolha o dia'}</h2>
        <Setas fita={fita} dias={dias} />
      </div>
      <Fita fita={fita} dias={dias} escolhido={dia?.data} aoEscolher={(d) => { setQual(d); setHora(null); }} />
      <div className="datas-pe">
        <div className="horas" role="group" aria-label="Horários de chegada">
          {(dia?.janelas ?? []).map((j) => (
            <button key={j.inicio} aria-pressed={hora?.inicio === j.inicio} onClick={() => setHora(j)}>{horaCurta(j.inicio)}</button>
          ))}
        </div>
        <button className="botao orcar" onClick={seguir}>Solicitar orçamento</button>
      </div>
    </section>
  );
}
