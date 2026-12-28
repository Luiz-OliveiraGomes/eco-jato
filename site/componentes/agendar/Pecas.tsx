'use client';
import { useState } from 'react';
import { catalogo, faltaEscolher, gruposDe, limparMedida, naoAtendemos, sinais, tiposDePeca } from '@/dominio/catalogo';
import { faltaFoto, guardarPeca, mudarQuantidade, removerPeca } from '@/dominio/rascunho';
import type { Peca } from '@/dominio/tipos';
import { apagarFotos, guardarFoto } from '~/estado/fotos';
import { juntarPeca } from '~/estado/pedido';
import { useRascunho } from '~/estado/rascunho';
import { novoId } from '~/estado/servidor';
import { Aviso, Campo, Escolha } from '../Campos';
import { Icone } from '../Icone';
import { ImagemDaPeca, Miniatura } from '../Pecas';

const LIMITE = 3;

export function Pecas({ tentou }: { tentou: boolean }) {
  const pecas = useRascunho((s) => s.rascunho.pecas);
  const juntar = (t: (typeof tiposDePeca)[number]) => {
    const id = juntarPeca(t);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };
  return (
    <>
      <div className="tipos">
        {tiposDePeca.map((t) => <button key={t} type="button" onClick={() => juntar(t)} aria-label={`Juntar ${catalogo[t].nome}`}><ImagemDaPeca tipo={t} /><span>{catalogo[t].nome}</span></button>)}
      </div>
      {pecas.map((p) => <Cartao key={p.id} peca={p} tentou={tentou} />)}
    </>
  );
}

function Cartao({ peca: p, tentou }: { peca: Peca; tentou: boolean }) {
  const alterar = useRascunho((s) => s.alterar);
  const [erro, setErro] = useState('');
  const mudar = (v: Partial<Peca>) => alterar((r) => guardarPeca(r, { ...r.pecas.find((x) => x.id === p.id)!, ...v }));
  const falta = faltaEscolher(p);
  const nome = catalogo[p.tipo].nome;
  const medidas = gruposDe(p).filter((g) => g.metros);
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
      {gruposDe(p).filter((g) => !g.metros).map((g) => <Escolha key={g.chave} titulo={g.nome} itens={g.opcoes} marcados={p.opcoes[g.chave] ? [p.opcoes[g.chave]] : []} aoMudar={(v) => mudar({ opcoes: { ...p.opcoes, [g.chave]: v } })} />)}
      {medidas.length > 0 && <div className="medidas">{medidas.map((g) => <Campo key={g.chave} rotulo={g.nome} inputMode="decimal" placeholder="2,20" value={p.opcoes[g.chave] ?? ''} aoMudar={(t) => mudar({ opcoes: { ...p.opcoes, [g.chave]: limparMedida(t) } })} />)}</div>}
      {naoAtendemos(p) && <Aviso tom="atencao" acao={{ titulo: 'Tirar do pedido', fazer: tirar }}>A gente não limpa tapete peludo.</Aviso>}
      {p.tipo === 'outro' && <Campo rotulo="Qual peça é?" value={p.descricao} aoMudar={(descricao) => mudar({ descricao })} maxLength={80} />}
      {tentou && falta.length > 0 && <p className="erro" role="alert">{p.tipo === 'outro' ? 'Escreva qual é a peça' : `Falta escolher: ${gruposDe(p).filter((g) => falta.includes(g.chave)).map((g) => g.nome.toLowerCase()).join(', ')}`}</p>}
      <Escolha titulo="Tem algo assim?" itens={sinais} marcados={p.sinais} aoMudar={(v) => mudar({ sinais: p.sinais.includes(v) ? p.sinais.filter((x) => x !== v) : [...p.sinais, v] })} />
      {p.sinais.length > 0 && (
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
