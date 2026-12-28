'use client';
import { useState } from 'react';
import { horaCurta, nomeDoDia, textoDaJanela, type Dia } from '@/dominio/agenda';
import type { Horario } from '@/dominio/tipos';
import { useConsulta } from '~/estado/consulta';
import { Aviso, Espera, Falha } from './Campos';
import { Fita, Setas, useFita } from './Fita';

/** Só aparecem horários em que o serviço inteiro cabe. */
export function Agenda({ buscar, chave, escolhido, aoEscolher, desejo }: { buscar: () => Promise<Dia[]>; chave: string; escolhido: Horario | null; aoEscolher: (h: Horario) => void; desejo?: Horario | null }) {
  const { dados: dias, erro, recarregar } = useConsulta(buscar, chave);
  const [dia, setDia] = useState<string | null>(null);
  const livres = dias?.filter((d) => d.janelas.length) ?? [];
  const preferido = dia ?? escolhido?.data ?? desejo?.data;
  const aberto = livres.find((d) => d.data === preferido) ?? livres[0];
  const data = aberto?.data;
  const fita = useFita(data);
  if (erro && !dias) return <Falha erro={erro} tentar={recarregar} />;
  if (!dias) return <Espera altura={230} />;
  if (!aberto) return <Aviso tom="atencao">Sem horário nas próximas semanas.</Aviso>;
  return (
    <div className="agenda">
      <div className="agenda-topo"><h3>{nomeDoDia(aberto.data, new Date())}</h3><Setas fita={fita} dias={dias} /></div>
      <Fita fita={fita} dias={dias} escolhido={data} aoEscolher={setDia} />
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
