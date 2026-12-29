'use client';
import { useState } from 'react';
import { catalogo, faltaEscolher, gruposDe, limparMedida, naoAtendemos, sinais, tiposDePeca } from '@/dominio/catalogo';
import { faltaFoto, guardarPeca, mudarQuantidade, removerPeca } from '@/dominio/rascunho';
import type { Grupo } from '@/dominio/catalogo';
import type { Peca } from '@/dominio/tipos';
import { apagarFotos, guardarFoto } from '~/estado/fotos';
import { comecarPeca } from '~/estado/pedido';
import { useRascunho } from '~/estado/rascunho';
import { novoId } from '~/estado/servidor';
import { Aviso, Campo, Escolha } from '../Campos';
import { Icone } from '../Icone';
import { ImagemDaPeca, Miniatura } from '../Pecas';

const LIMITE = 3;

/** Uma pergunta por vez: as já respondidas e a próxima. Medidas seguidas aparecem juntas. */
function perguntasDe(p: Peca): Grupo[][] {
  const falta = faltaEscolher(p), blocos: Grupo[][] = [];
  for (const g of gruposDe(p)) {
    const ultimo = blocos.at(-1);
    if (g.metros && ultimo?.[0].metros) ultimo.push(g);
    else if (ultimo?.some((x) => falta.includes(x.chave))) break;
    else blocos.push([g]);
  }
  return blocos;
}

export function Pecas({ tentou, seguirSem }: { tentou: boolean; seguirSem: (id: string) => void }) {
  const pecas = useRascunho((s) => s.rascunho.pecas);
  const [terminar, setTerminar] = useState<string | null>(null);
  const juntar = (t: (typeof tiposDePeca)[number]) => {
    const { id, termineAntes } = comecarPeca(t);
    setTerminar(termineAntes ? id : null);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };
  return (
    <>
      <div className="tipos">
        {tiposDePeca.map((t) => <button key={t} type="button" onClick={() => juntar(t)} aria-label={`Juntar ${catalogo[t].nome}`}><ImagemDaPeca tipo={t} /><span>{catalogo[t].nome}</span></button>)}
      </div>
      {pecas.map((p) => <Cartao key={p.id} peca={p} tentou={tentou} terminar={terminar === p.id} seguirSem={pecas.length > 1 ? () => seguirSem(p.id) : undefined} />)}
    </>
  );
}

function Cartao({ peca: p, tentou, terminar, seguirSem }: { peca: Peca; tentou: boolean; terminar: boolean; seguirSem?: () => void }) {
  const alterar = useRascunho((s) => s.alterar);
  const [erro, setErro] = useState('');
  const mudar = (v: Partial<Peca>) => alterar((r) => guardarPeca(r, { ...r.pecas.find((x) => x.id === p.id)!, ...v }));
  const falta = faltaEscolher(p);
  const nome = catalogo[p.tipo].nome;
  const buscar = async (arquivos: FileList | null) => {
    setErro('');
    try {
      const novas = [];
      for (const a of [...(arquivos ?? [])].slice(0, LIMITE - p.fotos.length)) novas.push(await guardarFoto(a, novoId()));
      mudar({ fotos: [...p.fotos, ...novas], semFoto: null });
    } catch { setErro('Não deu para abrir essa imagem. Tente outra.'); }
  };
  const tirar = () => { apagarFotos(p.fotos.map((f) => f.uri)); alterar((r) => removerPeca(r, p.id)); };
  return (
    <section id={p.id} className="cartao-peca" aria-label={nome}>
      <header>
        <h2>{nome}</h2>
        <div className="quantos">
          <button type="button" className="redondo claro" disabled={p.quantidade < 2} onClick={() => alterar((r) => mudarQuantidade(r, p.id, p.quantidade - 1))} aria-label="Diminuir"><Icone nome="menos" /></button>
          <output aria-label="Quantidade">{p.quantidade}</output>
          <button type="button" className="redondo claro" onClick={() => alterar((r) => mudarQuantidade(r, p.id, p.quantidade + 1))} aria-label="Aumentar"><Icone nome="mais" /></button>
          <button type="button" className="redondo claro" onClick={tirar} aria-label={`Tirar ${nome}`}><Icone nome="lixo" /></button>
        </div>
      </header>
      {perguntasDe(p).map(([g, ...mais]) => g.metros
        ? <div key={g.chave} className="medidas">{[g, ...mais].map((m) => <Campo key={m.chave} rotulo={m.nome} inputMode="decimal" placeholder="2,20" value={p.opcoes[m.chave] ?? ''} aoMudar={(t) => mudar({ opcoes: { ...p.opcoes, [m.chave]: limparMedida(t) } })} />)}</div>
        : <Escolha key={g.chave} titulo={g.nome} itens={g.opcoes} marcados={p.opcoes[g.chave] ? [p.opcoes[g.chave]] : []} aoMudar={(v) => mudar({ opcoes: { ...p.opcoes, [g.chave]: v } })} />)}
      {naoAtendemos(p) && <Aviso tom="atencao" acao={{ titulo: 'Tirar do pedido', fazer: tirar }}>A gente não limpa tapete peludo.</Aviso>}
      {p.tipo === 'outro' && <Campo rotulo="Qual peça é?" value={p.descricao} aoMudar={(descricao) => mudar({ descricao })} maxLength={80} />}
      {(tentou || terminar) && falta.length > 0 && (
        <div className="falta-na-peca">
          <p className="erro" role="alert">{p.tipo === 'outro' ? 'Escreva qual é a peça' : terminar && !tentou ? 'Termine esta peça antes de juntar outra' : 'Falta responder esta pergunta'}</p>
          {seguirSem && <button type="button" className="texto-botao" onClick={() => { apagarFotos(p.fotos.map((f) => f.uri)); seguirSem(); }}>Tirar {nome.toLowerCase()} e continuar</button>}
        </div>
      )}
      {!falta.length && !naoAtendemos(p) && <Escolha titulo="O móvel tem algum destes problemas? Se não tiver, é só continuar." itens={sinais} marcados={p.sinais} aoMudar={(v) => mudar({ sinais: p.sinais.includes(v) ? p.sinais.filter((x) => x !== v) : [...p.sinais, v] })} />}
      {!falta.length && p.sinais.length > 0 && (
        <div className="fotos">
          <h3>Mostre de perto</h3>
          <div className="fotos-linha">
            {p.fotos.map((f, i) => <Miniatura key={f.id} foto={f} nome={`foto ${i + 1}`} tirar={() => { apagarFotos([f.uri]); mudar({ fotos: p.fotos.filter((x) => x.id !== f.id) }); }} />)}
            {p.fotos.length < LIMITE && <label className="nova-foto"><Icone nome="camera" tamanho={26} /><span>Foto</span><input type="file" accept="image/*" multiple onChange={(e) => { void buscar(e.target.files); e.target.value = ''; }} /></label>}
          </div>
          {erro && <Aviso tom="erro">{erro}</Aviso>}
          {!p.fotos.length && <Escolha titulo="Prefere sem foto?" itens={[{ valor: 'pessoa', nome: 'Avaliar na visita' }, { valor: 'descrever', nome: 'Descrever' }]} marcados={p.semFoto ? [p.semFoto] : []} aoMudar={(v) => mudar({ semFoto: p.semFoto === v ? null : v })} />}
          {!p.fotos.length && p.semFoto === 'descrever' && <Campo longo rotulo="Como está?" value={p.descricao} aoMudar={(descricao) => mudar({ descricao })} maxLength={300} />}
          {tentou && faltaFoto(p) && <p className="erro" role="alert">Mande uma foto ou escolha uma das opções</p>}
        </div>
      )}
    </section>
  );
}
