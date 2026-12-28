'use client';
import { useState } from 'react';
import { nomeDoDia, horaCurta } from '@/dominio/agenda';
import { catalogo } from '@/dominio/catalogo';
import { formatarReais } from '@/dominio/estimativa';
import type { Peca } from '@/dominio/tipos';
import { buscar, semFiltros, type Filtros, type Profissional } from '@/parceiros/dominio/busca';
import { acharBairro, bairroPadrao, notaDe, textoDaNota, textoKm } from '@/parceiros/dominio/regras';
import { useConsulta } from '~/estado/consulta';
import { servidor } from '~/estado/servidor';
import { Aviso, Espera, Falha, Folha } from './Campos';
import { Icone } from './Icone';
import { Mapa } from './Mapa';

export const iniciais = (nome: string) => nome.split(' ').map((n) => n[0]).slice(0, 2).join('');
export const Monograma = ({ nome, cor }: { nome: string; cor: number }) => <span className={`monograma cor${cor % 5}`} aria-hidden>{iniciais(nome)}</span>;
export function Nota({ p }: { p: Pick<Profissional, 'resumo'> }) {
  const n = notaDe(p);
  return <span className="nota">{n !== null && <Icone nome="estrela" tamanho={16} cheio />}{textoDaNota(n)}{p.resumo.total > 0 && <small>({p.resumo.total})</small>}</span>;
}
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
    { nome: 'Nota 4,5 ou mais', sim: f.notaMin === 4.5, mudar: { notaMin: f.notaMin === 4.5 ? null : 4.5 } },
  ];
  return (
    <div className="pessoas">
      <Mapa foco={casa} zoom={1.7} rotulo={`Profissionais perto de ${casa.nome}`}>
        <circle cx={casa.x} cy={casa.y} r={9} fill="#101316" stroke="#fff" strokeWidth={4} />
        {lista.map((p) => (
          <g key={p.id} transform={`translate(${p.x} ${p.y})`} className="no-mapa" data-sim={p.id === escolhida || undefined} onClick={() => setVer(p)}>
            <circle r={26} /><text textAnchor="middle" dominantBaseline="central">{iniciais(p.nome)}</text>
          </g>
        ))}
      </Mapa>
      <div>
        <div className="filtros" role="group" aria-label="Filtros">{filtros.map((x) => <button key={x.nome} type="button" aria-pressed={x.sim} onClick={() => setF({ ...f, ...x.mudar })}>{x.nome}</button>)}</div>
        {vazio && <Aviso tom="atencao" acao={vazio === 'filtros' ? { titulo: 'Tirar filtros', fazer: () => setF(semFiltros) } : undefined}>{vazios[vazio]}</Aviso>}
        <ul className="lista-pessoas">
          {lista.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setVer(p)} data-sim={p.id === escolhida || undefined}>
                <Monograma nome={p.nome} cor={p.cor} />
                <span><b>{p.nome}</b><span><Nota p={p} /><span className="km">{textoKm(p.km)}</span></span></span>
                <span className="direita">{p.centavos !== null && <b>{formatarReais(p.centavos)}</b>}{p.proxima && <span>{nomeDoDia(p.proxima.data, new Date()).split(',')[0]}, {horaCurta(p.proxima.inicio)}</span>}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Folha aberta={!!ver} titulo={ver?.nome ?? ''} fechar={() => setVer(null)}>
        {ver && (
          <div className="perfil">
            <p className="perfil-linha"><Monograma nome={ver.nome} cor={ver.cor} /><Nota p={ver} /><span>{ver.servicos ? `${ver.servicos} serviços` : 'Primeiros serviços'}</span><span>{ver.bairro}</span></p>
            {ver.sobre && <p>{ver.sobre}</p>}
            <p className="etiquetas">{ver.especialidades.map((e) => <span key={e}>{catalogo[e].nome}</span>)}</p>
            {ver.avaliacoes.slice(0, 3).map((a) => <blockquote key={a.id}><p>{a.texto || a.marcas.join(', ')}</p><footer>{a.autor}, nota {a.nota}</footer></blockquote>)}
            <button type="button" className="botao largo" onClick={() => { aoEscolher(ver); setVer(null); }}>Escolher {ver.nome.split(' ')[0]}{ver.centavos !== null && `, ${formatarReais(ver.centavos)}`}</button>
          </div>
        )}
      </Folha>
    </div>
  );
}
