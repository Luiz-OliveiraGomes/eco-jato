'use client';
import { useState } from 'react';
import { nomeDoDia, horaCurta } from '@/dominio/agenda';
import type { Peca } from '@/dominio/tipos';
import { buscar, semFiltros, type Filtros, type Profissional } from '@/parceiros/dominio/busca';
import { acharBairro, bairroPadrao, textoKm } from '@/parceiros/dominio/regras';
import { useConsulta } from '~/estado/consulta';
import { servidor } from '~/estado/servidor';
import { Aviso, Espera, Falha, Folha } from './Campos';
import { Mapa } from './Mapa';
import { Marcas, Monograma, Nota, Perfil, naTela } from './Perto';

const vazios = { sem_cobertura: 'Ninguém atende este bairro ainda.', ninguem_faz_tudo: 'Ninguém faz todas estas peças juntas.', agenda_cheia: 'Todos estão com a agenda cheia.', filtros: 'Ninguém com esses filtros.' };

/** Lista e mapa mostram as mesmas pessoas, na mesma ordem. */
export function Pessoas({ onde, pecas, escolhida, aoEscolher, menos = [] }: { onde: { bairro: string; cidade: string }; pecas: Peca[]; escolhida?: string; aoEscolher: (p: Profissional) => void; menos?: string[] }) {
  const { dados, erro, recarregar } = useConsulta(() => servidor.procura.profissionais({ ...onde, pecas }), `${onde.bairro}${pecas.map((p) => p.tipo).join()}`);
  const [f, setF] = useState<Filtros>(semFiltros);
  const [ver, setVer] = useState<Profissional | null>(null);
  if (erro && !dados) return <Falha erro={erro} tentar={recarregar} />;
  if (!dados) return <Espera altura={360} />;
  const { lista, vazio } = buscar(dados.filter((p) => !menos.includes(p.id)), f);
  const casa = acharBairro(onde.bairro, onde.cidade) ?? bairroPadrao;
  const filtros: { nome: string; sim: boolean; mudar: Partial<Filtros> }[] = [
    { nome: 'Esta semana', sim: f.quando === 'semana', mudar: { quando: f.quando === 'semana' ? 'qualquer' : 'semana' } },
    { nome: 'De manhã', sim: f.turno === 'manha', mudar: { turno: f.turno === 'manha' ? 'qualquer' : 'manha' } },
    { nome: 'À tarde', sim: f.turno === 'tarde', mudar: { turno: f.turno === 'tarde' ? 'qualquer' : 'tarde' } },
    // Enquanto ninguém tem nota, o filtro só esconderia todo mundo.
    ...(lista.some((p) => p.resumo.total) || f.notaMin ? [{ nome: 'Nota 4,5 ou mais', sim: f.notaMin === 4.5, mudar: { notaMin: f.notaMin === 4.5 ? null : 4.5 } }] : []),
  ];
  return (
    <div className="pessoas">
      <Mapa foco={casa} zoom={1.7} rotulo={`Profissionais perto de ${casa.nome}`}>
        {(z) => (
          <>
            <g style={naTela(casa, 1.7)}><circle r={9} fill="#101316" stroke="#fff" strokeWidth={4} /></g>
            <Marcas lista={lista} zoom={z} casa={casa} escolhida={escolhida} aoVer={(p) => (p.length > 1 ? document.getElementById(`pessoa-${p[0].id}`)?.focus() : setVer(p[0]))} />
          </>
        )}
      </Mapa>
      <div>
        <div className="filtros" role="group" aria-label="Filtros">{filtros.map((x) => <button key={x.nome} type="button" aria-pressed={x.sim} onClick={() => setF({ ...f, ...x.mudar })}>{x.nome}</button>)}</div>
        {vazio && <Aviso tom="atencao" acao={vazio === 'filtros' ? { titulo: 'Tirar filtros', fazer: () => setF(semFiltros) } : undefined}>{vazios[vazio]}</Aviso>}
        <ul className="lista-pessoas">
          {lista.map((p) => (
            <li key={p.id}>
              <button id={`pessoa-${p.id}`} type="button" onClick={() => setVer(p)} data-sim={p.id === escolhida || undefined}>
                <Monograma nome={p.nome} cor={p.cor} foto={p.foto} />
                <span><b>{p.nome}</b><span><Nota p={p} /><span className="km">{textoKm(p.km)}</span></span></span>
                <span className="direita">{p.proxima && <span>{nomeDoDia(p.proxima.data, new Date()).split(',')[0]}, {horaCurta(p.proxima.inicio)}</span>}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Folha aberta={!!ver} titulo={ver?.nome ?? ''} fechar={() => setVer(null)}>
        {ver && <Perfil p={ver} acao={`Escolher ${ver.nome.split(' ')[0]}`} fazer={() => { aoEscolher(ver); setVer(null); }} />}
      </Folha>
    </div>
  );
}
