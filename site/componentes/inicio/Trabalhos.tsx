'use client';
import { trabalhos, type Trabalho } from '~/dados/vitrine';
import { useFita } from '../Fita';
import { Icone } from '../Icone';

const arquivo = (nome: string) => `/trabalhos/${nome}`;
function Midia({ t }: { t: Trabalho }) {
  if (t.tipo === 'video') return <video src={arquivo(t.arquivo)} poster={arquivo(t.capa)} controls playsInline preload="none" aria-label={t.legenda} />;
  if (t.tipo === 'foto') return <img src={arquivo(t.arquivo)} alt={t.legenda} loading="lazy" />;
  return <div className="par" data-empilhar={t.empilhar}><span><img src={arquivo(t.antes)} alt={`Antes: ${t.legenda}`} loading="lazy" /><b>Antes</b></span><span><img src={arquivo(t.depois)} alt={`Depois: ${t.legenda}`} loading="lazy" /><b>Depois</b></span></div>;
}

/** Fotos e vídeos de atendimentos reais. */
export function Trabalhos() {
  const { ref, pontas, medir, andar } = useFita();
  if (!trabalhos.length) return null;
  return (
    <section className="moldura trabalhos" aria-labelledby="t-trabalhos">
      <div className="trabalhos-topo">
        <h2 id="t-trabalhos">Antes e depois</h2>
        <span className="setas">
          <button type="button" className="redondo claro" disabled={pontas.inicio} onClick={() => andar(-1)} aria-label="Trabalhos anteriores"><Icone nome="esquerda" /></button>
          <button type="button" className="redondo claro" disabled={pontas.fim} onClick={() => andar(1)} aria-label="Próximos trabalhos"><Icone nome="direita" /></button>
        </span>
      </div>
      <div className="trabalhos-fila" ref={ref} onScroll={medir} tabIndex={0} role="group" aria-label="Fotos e vídeos">
        {trabalhos.map((t) => <figure key={t.legenda}><Midia t={t} /><figcaption>{t.legenda}</figcaption></figure>)}
      </div>
    </section>
  );
}
