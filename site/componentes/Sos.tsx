'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { catalogo, tiposDePeca } from '@/dominio/catalogo';
import { orientar, type Causa, type TecidoSos, type Tempo } from '@/dominio/sos';
import type { TipoPeca } from '@/dominio/tipos';
import { juntarPeca } from '~/estado/pedido';
import { Aviso, Escolha } from './Campos';
import { Icone } from './Icone';
import { Pagina } from './Pagina';

const tempos: { valor: Tempo; nome: string }[] = [{ valor: 'agora', nome: 'Agora' }, { valor: 'hoje', nome: 'Hoje' }, { valor: 'antiga', nome: 'Faz dias' }];
const causas: { valor: Causa; nome: string }[] = [{ valor: 'bebida', nome: 'Bebida' }, { valor: 'gordura', nome: 'Gordura' }, { valor: 'urina', nome: 'Urina' }, { valor: 'tinta', nome: 'Tinta' }, { valor: 'nao_sei', nome: 'Não sei' }];
const tecidos: { valor: TecidoSos; nome: string }[] = [{ valor: 'tecido', nome: 'Tecido' }, { valor: 'couro', nome: 'Couro' }, { valor: 'nao_sei', nome: 'Não sei' }];

export function Sos() {
  const router = useRouter();
  const [tempo, setTempo] = useState<Tempo | null>(null);
  const [causa, setCausa] = useState<Causa | null>(null);
  const [tecido, setTecido] = useState<TecidoSos | null>(null);
  const o = tempo && causa && tecido ? orientar({ tempo, causa, tecido }) : null;
  // Quem abriu está com pressa: a resposta vem para a tela sozinha.
  const resposta = useRef<HTMLDivElement>(null);
  const respondeu = o ? `${tempo}${causa}${tecido}` : '';
  useEffect(() => {
    const r = respondeu && resposta.current?.getBoundingClientRect();
    if (r && r.bottom > innerHeight - 90) resposta.current?.scrollIntoView({ block: 'start' });
  }, [respondeu]);
  const pedir = (tipo: TipoPeca) => {
    const temTecido = catalogo[tipo].grupos.some((g) => g.chave === 'tecido');
    juntarPeca(tipo, { sinais: ['mancha'], opcoes: temTecido && tecido ? { tecido } : {}, descricao: tipo === 'outro' ? '' : `Mancha de ${causas.find((c) => c.valor === causa)?.nome.toLowerCase()}` });
    router.push('/agendar');
  };
  return (
    <Pagina titulo="Derramou? Não esfregue" classe="sos">
      <div className="sos-corpo">
        <div className="sos-perguntas">
          <Escolha titulo="Quando foi?" itens={tempos} marcados={tempo ? [tempo] : []} aoMudar={setTempo} />
          <Escolha titulo="O que caiu?" itens={causas} marcados={causa ? [causa] : []} aoMudar={setCausa} />
          <Escolha titulo="Em qual material?" itens={tecidos} marcados={tecido ? [tecido] : []} aoMudar={setTecido} />
        </div>
        <div ref={resposta} className="sos-resposta grao escuro barro" aria-live="polite">
          {o ? (
            <>
              <h2>{o.caminho === 'agora' ? 'Faça agora' : 'Melhor avaliar'}</h2>
              <ol>{o.faca.map((f) => <li key={f}>{f}</li>)}</ol>
              <h3>Evite</h3><ul>{o.evite.map((f) => <li key={f}><Icone nome="fechar" />{f}</li>)}</ul>
              <Aviso tom="atencao">Dicas provisórias, ainda sem aprovação da Eco Jato.</Aviso>
            </>
          ) : <p className="sos-espera">Responda às três perguntas e veja o que fazer.</p>}
        </div>
      </div>
      {o && <section className="sos-pedir"><h2>Quer que a gente avalie? Toque na peça</h2><div className="tipos-texto">{tiposDePeca.map((t) => <button key={t} type="button" onClick={() => pedir(t)}>{catalogo[t].nome}</button>)}</div></section>}
    </Pagina>
  );
}
