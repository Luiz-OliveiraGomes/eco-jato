'use client';
import { catalogo } from '@/dominio/catalogo';
import { agrupar } from '@/parceiros/dominio/grupos';
import type { Profissional } from '@/parceiros/dominio/busca';
import { notaDe, textoDaNota } from '@/parceiros/dominio/regras';
import { enderecoDoServidor } from '~/estado/remoto';
import { Icone } from './Icone';

export const iniciais = (nome: string) => nome.split(' ').map((n) => n[0]).slice(0, 2).join('');
export const Monograma = ({ nome, cor, foto }: { nome: string; cor: number; foto?: string }) => (
  <span className={`monograma cor${cor % 5}`} aria-hidden>{foto ? <img src={`${enderecoDoServidor}/api/retrato/${foto}`} alt="" width={52} height={52} /> : iniciais(nome)}</span>
);
export function Nota({ p }: { p: Pick<Profissional, 'resumo'> }) {
  const n = notaDe(p);
  return <span className="nota">{n !== null && <Icone nome="estrela" tamanho={16} cheio />}{textoDaNota(n)}{p.resumo.total > 0 && <small>({p.resumo.total})</small>}</span>;
}

/** `--z` acompanha a aproximação do mapa: a marca não cresce junto. */
export const naTela = (p: { x: number; y: number }, tamanho: number) => ({ transform: `translate(${p.x}px, ${p.y}px) scale(calc(${tamanho} / var(--z)))` });
/** O tamanho na tela é o mesmo em qualquer aproximação. Quem ficaria em cima do outro vira um número. */
export function Marcas({ lista, zoom, casa, escolhida, aoVer }: { lista: Profissional[]; zoom: number; casa?: { x: number; y: number } | null; escolhida?: string; aoVer: (p: Profissional[]) => void }) {
  const s = 1.7 / zoom;
  // Quem é do mesmo bairro fica ao lado da casa, sem cobrir o ponto dela.
  const aoLado = (p: { x: number; y: number }) => {
    const x = casa ? p.x - casa.x : 0, y = casa ? p.y - casa.y : 0, d = Math.hypot(x, y), livre = 46 * s;
    if (!casa || d >= livre) return p;
    return d < 1 ? { x: casa.x + livre * 0.8, y: casa.y - livre * 0.6 } : { x: casa.x + (x / d) * livre, y: casa.y + (y / d) * livre };
  };
  return agrupar(lista.map((p) => ({ id: p.id, ...aoLado({ x: p.x, y: p.y }) })), 50 * s, escolhida ?? null).map((g) => {
    const p = lista.filter((x) => g.ids.includes(x.id));
    return (
      <g key={g.chave} style={naTela(g, 1.7)} className="no-mapa" data-sim={g.ids[0] === escolhida || undefined} onClick={() => aoVer(p)}>
        <circle r={26} /><text textAnchor="middle" dominantBaseline="central">{p.length > 1 ? p.length : iniciais(p[0].nome)}</text>
      </g>
    );
  });
}

export function Perfil({ p, acao, fazer }: { p: Profissional; acao: string; fazer: () => void }) {
  return (
    <div className="perfil">
      <p className="perfil-linha"><Monograma nome={p.nome} cor={p.cor} foto={p.foto} /><Nota p={p} /><span>{p.servicos ? `${p.servicos} serviços` : 'Primeiros serviços'}</span><span>{p.bairro}</span></p>
      {p.sobre && <p>{p.sobre}</p>}
      <p className="etiquetas">{p.especialidades.map((e) => <span key={e}>{catalogo[e].nome}</span>)}</p>
      {p.avaliacoes.slice(0, 3).map((a) => <blockquote key={a.id}><p>{a.texto || a.marcas.join(', ')}</p><footer>{a.autor}, nota {a.nota}</footer></blockquote>)}
      <button type="button" className="botao largo" onClick={fazer}>{acao}</button>
    </div>
  );
}
