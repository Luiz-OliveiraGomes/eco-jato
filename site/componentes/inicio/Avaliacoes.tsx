'use client';
import { useEffect, useRef, useState } from 'react';
import { avaliacoes, google, type Avaliacao } from '~/dados/vitrine';
import { useFita } from '../Fita';
import { Icone } from '../Icone';

const iniciais = (nome: string) => nome.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

/** Texto comprido aparece cortado, com um botão para abrir. */
function Cartao({ a }: { a: Avaliacao }) {
  const texto = useRef<HTMLQuoteElement>(null);
  const [aberto, setAberto] = useState(false);
  const [sobra, setSobra] = useState(false);
  useEffect(() => {
    const medir = () => { const t = texto.current; if (t && !aberto) setSobra(t.scrollHeight > t.clientHeight + 2); };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [aberto]);
  return (
    <div role="listitem" className="cartao-nota">
      <header><i aria-hidden>{iniciais(a.nome)}</i><b>{a.nome}</b><span className="nota" role="img" aria-label={`Nota ${a.nota} de 5`}>{a.nota}<Icone nome="estrela" tamanho={19} cheio /></span></header>
      <blockquote ref={texto} data-aberto={aberto || undefined}>“{a.texto}”</blockquote>
      {sobra && <button type="button" className="texto-botao" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{aberto ? 'Mostrar menos' : 'Ler tudo'}</button>}
    </div>
  );
}

export function Avaliacoes() {
  const { ref, pontas, medir, andar } = useFita();
  const cabeTudo = pontas.inicio && pontas.fim;
  return (
    <section className="moldura avaliacoes" aria-labelledby="t-avaliacoes">
      <div className="avaliacoes-topo">
        <h2 id="t-avaliacoes">O que dizem nossos clientes</h2>
        <p><b>{google.nota.toFixed(1).replace('.', ',')}</b><Icone nome="estrela" cheio />{google.total} avaliações no Google</p>
      </div>
      <div className="avaliacoes-fila" ref={ref} onScroll={medir} tabIndex={cabeTudo ? undefined : 0} role="list" aria-label="Avaliações">
        {avaliacoes.map((a) => <Cartao key={a.nome + a.texto} a={a} />)}
        <div role="listitem" className="cartao-nota todas"><a href={google.link} target="_blank" rel="noreferrer"><span>Veja as {google.total} avaliações no Google</span><span className="redondo claro gira"><Icone nome="seta" /></span></a></div>
      </div>
      {!cabeTudo && (
        <div className="avaliacoes-setas">
          <button type="button" disabled={pontas.inicio} onClick={() => andar(-1)} aria-label="Avaliações anteriores"><Icone nome="esquerda" tamanho={26} /></button>
          <button type="button" disabled={pontas.fim} onClick={() => andar(1)} aria-label="Próximas avaliações"><Icone nome="direita" tamanho={26} /></button>
        </div>
      )}
    </section>
  );
}
