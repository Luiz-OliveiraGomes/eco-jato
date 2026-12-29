'use client';
import { useEffect, useRef, useState } from 'react';
import { horaCurta } from '@/dominio/agenda';
import { formatarCelular } from '@/dominio/area';
import { catalogo } from '@/dominio/catalogo';
import { conferencias, formatarCpf, nomeDaExperiencia, nomeDoEquipamento, provas as tipos, type CandidaturaDaGestao, type Decisao, type SituacaoDaCandidatura, type TipoDeProva } from '@/parceiros/dominio/candidatura';
import { diasDaSemana } from '@/parceiros/dominio/nomes';
import type { Consulta } from '~/estado/consulta';
import { gestao } from '~/estado/gestao';
import { Aviso, Campo, Falha, Folha } from '../Campos';
import { Icone } from '../Icone';

const filas: { de: SituacaoDaCandidatura; nome: string; vazio: string }[] = [
  { de: 'em_analise', nome: 'Para analisar', vazio: 'Ninguém esperando por você.' },
  { de: 'ajustes', nome: 'Esperando ajuste', vazio: 'Nenhum ajuste pendente.' },
  { de: 'aprovado', nome: 'Aprovados', vazio: 'Ninguém aprovado pelo aplicativo ainda.' },
  { de: 'recusado', nome: 'Recusados', vazio: 'Ninguém recusado.' },
];
const respostas: Record<Exclude<Decisao, 'aprovado'>, { titulo: string; prontas: string[] }> = {
  ajustes: { titulo: 'Pedir ajuste', prontas: ['A foto do documento não está legível.', 'Na selfie, mostre o documento ao lado do rosto.', 'Mande fotos dos seus trabalhos.', 'Mande fotos dos seus equipamentos.'] },
  recusado: { titulo: 'Recusar', prontas: ['Não conseguimos confirmar os seus dados.', 'Ainda não atendemos esta região.', 'O equipamento não atende ao serviço.'] },
};
const quando = (v: string) => new Date(v).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const quantas = (c: CandidaturaDaGestao, tipo: TipoDeProva) => c.provas.filter((p) => p.tipo === tipo).length;

/** A imagem só existe na memória da página: nada fica guardado no navegador. */
function Prova({ id, nome, ampliar }: { id?: string; nome: string; ampliar?: (src: string, nome: string) => void }) {
  const [foto, setFoto] = useState<{ id: string; src: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    gestao.fotoDaCandidatura(id).then((b) => vivo && setFoto({ id, src: `data:image/jpeg;base64,${b}` }), () => vivo && setFoto({ id, src: '' }));
    return () => { vivo = false; };
  }, [id]);
  const src = foto && foto.id === id ? foto.src : null;
  if (!id || src === '') return <span className="prova sem"><Icone nome="pessoa" /><span>{id ? 'Não abriu' : 'Sem foto'}</span></span>;
  if (!ampliar) return <span className="prova">{src && <img src={src} alt={nome} />}</span>;
  return <button type="button" className="prova" disabled={!src} aria-label={`Ampliar ${nome}`} onClick={() => src && ampliar(src, nome)}>{src && <img src={src} alt={nome} />}</button>;
}

/** Quem quer ser parceiro. Um cartão por pessoa; ao abrir, tudo o que ela mandou. */
export function Aprovacoes({ dados, carregando, recarregar, inicial }: Omit<Consulta<CandidaturaDaGestao[]>, 'erro'> & { inicial?: string | null }) {
  const [fila, setFila] = useState<SituacaoDaCandidatura>('em_analise');
  const [aberta, setAberta] = useState(inicial ?? null);
  const c = dados?.find((x) => x.id === aberta), lista = dados?.filter((x) => x.situacao === fila) ?? [];
  return (
    <div className="aprovacoes">
      {dados && <>
        <div className="filas" role="group" aria-label="Cadastros por situação">
          {filas.map((f) => <button key={f.de} type="button" aria-pressed={fila === f.de} onClick={() => setFila(f.de)}><strong>{dados.filter((x) => x.situacao === f.de).length}</strong><span>{f.nome}</span></button>)}
        </div>
        {!lista.length && <div className="vazio"><h2>{filas.find((f) => f.de === fila)!.vazio}</h2>{fila === 'em_analise' && <p>Quem se cadastra pelo aplicativo aparece aqui.</p>}<button type="button" className="texto-botao" disabled={carregando} onClick={recarregar}>Atualizar</button></div>}
        <div className="gestao-lista">{lista.map((x) => <Cartao key={x.id} c={x} abrir={() => setAberta(x.id)} />)}</div>
      </>}
      <Folha larga aberta={!!c} titulo={c?.dados.nome ?? ''} fechar={() => setAberta(null)}>{c && <Ficha key={`${c.id}${c.versao}${c.situacao}`} c={c} pronto={() => { setAberta(null); recarregar(); }} mudou={recarregar} />}</Folha>
    </div>
  );
}

const alertas = (c: CandidaturaDaGestao) => [c.cpfRepetido && 'CPF já usado em outro cadastro', !c.celularConfirmado && 'Celular diferente do confirmado por código'].filter((x): x is string => !!x);

function Cartao({ c, abrir }: { c: CandidaturaDaGestao; abrir: () => void }) {
  const d = c.dados, de = (t: TipoDeProva) => c.provas.find((p) => p.tipo === t)?.id;
  const identidade = c.situacao === 'em_analise' || c.situacao === 'ajustes';
  return (
    <article className="cartao candidato">
      {c.provas.length > 0 && <div className="candidato-fotos"><Prova id={de('trabalho')} nome={`Trabalho de ${d.nome}`} /><Prova id={de('equipamento')} nome={`Equipamento de ${d.nome}`} />{identidade && <Prova id={de('selfie')} nome={`Selfie de ${d.nome}`} />}</div>}
      <header><div><h3>{d.nome}</h3><p className="motivo">{d.bairro}, {d.cidade}</p></div><span>{quando(c.enviadaEm)}</span></header>
      <ul className="veio">
        {identidade && <li><Icone nome="certo" tamanho={18} />Documento e selfie</li>}
        {quantas(c, 'trabalho') > 0 && <li><Icone nome="certo" tamanho={18} />{quantas(c, 'trabalho')} fotos de trabalho</li>}
        <li><Icone nome="certo" tamanho={18} />{d.equipamentos.length} {d.equipamentos.length === 1 ? 'equipamento' : 'equipamentos'}</li>
        <li><Icone nome="certo" tamanho={18} />{nomeDaExperiencia(d.experiencia)}</li>
      </ul>
      {identidade && alertas(c).map((a) => <p key={a} className="erro">{a}</p>)}
      {c.motivo && <p className="motivo">{c.motivo}</p>}
      {c.decisao && <p className="motivo">Por {c.decisao.por}, {quando(c.decisao.em)}</p>}
      <div className="acoes"><button type="button" className={`botao${c.situacao === 'em_analise' ? '' : ' claro'}`} onClick={abrir}>{c.situacao === 'em_analise' ? 'Analisar' : 'Ver cadastro'}</button></div>
    </article>
  );
}

function Ficha({ c, pronto, mudou }: { c: CandidaturaDaGestao; pronto: () => void; mudou: () => void }) {
  const d = c.dados, analise = c.situacao === 'em_analise';
  const [conferido, setConferido] = useState<string[]>([]);
  const [resposta, setResposta] = useState<Exclude<Decisao, 'aprovado'> | null>(null);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const [grande, setGrande] = useState<{ src: string; nome: string } | null>(null);
  const zoom = useRef<HTMLDialogElement>(null);
  const ampliar = (src: string, nome: string) => { setGrande({ src, nome }); zoom.current?.showModal(); };
  const decidir = async (para: Decisao) => {
    if (ocupado) return;
    setOcupado(true);
    setFalha(null);
    try { await gestao.decidirCandidatura(c.id, c.versao, para, para === 'aprovado' ? { conferido } : { motivo: motivo.trim() }); pronto(); } catch (e) { setFalha(e); setOcupado(false); mudou(); }
  };
  const fotos = (tipo: TipoDeProva) => c.provas.filter((p) => p.tipo === tipo).map((p, i) => <figure key={p.id}><Prova id={p.id} nome={`${tipos[tipo].nome} ${i + 1}`} ampliar={ampliar} /></figure>);
  const identidade: TipoDeProva[] = ['selfie', 'documento_frente', 'documento_verso'];
  const falta = conferencias.length - conferido.length;
  const linhas: [string, React.ReactNode][] = [
    ['Nome completo', d.nomeCompleto],
    ...(d.cpf ? [['CPF', formatarCpf(d.cpf)] as [string, string]] : []),
    ['Celular', <><a href={`https://wa.me/55${d.celular}`} target="_blank" rel="noopener noreferrer">{formatarCelular(d.celular)}</a>{c.celularConfirmado && ', confirmado por código'}</>],
    ['Experiência', nomeDaExperiencia(d.experiencia)],
    ...(d.referencias ? [['Referências', d.referencias] as [string, string]] : []),
    ['Limpa', d.especialidades.map((t) => catalogo[t].nome).join(', ')],
    ['Atende', `${d.bairro}, ${d.cidade}, até ${d.alcanceKm} km`],
    ['Horário', `${d.dias.map((x) => diasDaSemana[x]).join(', ')}, ${horaCurta(d.inicio)} às ${horaCurta(d.fim)}`],
    ...(d.sobre ? [['Apresentação', d.sobre] as [string, string]] : []),
  ];
  return (
    <div className="analise">
      <div className="analise-tudo">
        {(analise || c.situacao === 'ajustes') && alertas(c).map((a) => <Aviso key={a} tom="atencao">{a}. Confira antes de aprovar.</Aviso>)}
        {c.provas.some((p) => p.tipo === 'selfie') ? (
          <section><h3>É a mesma pessoa?</h3><div className="provas identidade">{identidade.map((t) => <figure key={t}><Prova id={c.provas.find((p) => p.tipo === t)?.id} nome={tipos[t].nome} ampliar={ampliar} /><figcaption>{tipos[t].nome}</figcaption></figure>)}</div></section>
        ) : <Aviso>As fotos do documento e a selfie foram apagadas depois da resposta.</Aviso>}
        <section><h3>Dados</h3><dl className="dados">{linhas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></section>
        <section><h3>Equipamentos</h3><p>{d.equipamentos.map(nomeDoEquipamento).join(', ')}</p><div className="provas">{fotos('equipamento')}</div></section>
        {quantas(c, 'trabalho') > 0 && <section><h3>Trabalhos</h3><div className="provas">{fotos('trabalho')}</div></section>}
        {quantas(c, 'rosto') > 0 && <section><h3>Foto do perfil</h3><p>É a que o cliente vai ver.</p><div className="provas">{fotos('rosto')}</div></section>}
      </div>
      <aside className="decisao">
        {analise ? <>
          <h3>{resposta ? respostas[resposta].titulo : 'Conferência'}</h3>
          {!resposta && <>
            {conferencias.map((x) => <label key={x.valor} className="marcar"><input type="checkbox" checked={conferido.includes(x.valor)} onChange={(e) => setConferido((l) => (e.target.checked ? [...l, x.valor] : l.filter((v) => v !== x.valor)))} />{x.nome}</label>)}
            <button type="button" className="botao" disabled={falta > 0 || ocupado} onClick={() => void decidir('aprovado')}>{ocupado ? 'Aprovando' : 'Aprovar'}</button>
            <p className="motivo">{falta > 0 ? `Marque ${falta === 1 ? 'o item que falta' : `os ${falta} itens`} para aprovar.` : 'Aprovando, a pessoa já aparece para os clientes.'}</p>
            <div className="acoes">{(['ajustes', 'recusado'] as const).map((x) => <button key={x} type="button" className="texto-botao" onClick={() => { setResposta(x); setMotivo(''); }}>{respostas[x].titulo}</button>)}</div>
          </>}
          {resposta && <>
            <div className="prontas">{respostas[resposta].prontas.map((t) => <button key={t} type="button" onClick={() => setMotivo(t)}>{t}</button>)}</div>
            <Campo longo rotulo="O que a pessoa vai ler" value={motivo} aoMudar={setMotivo} maxLength={200} />
            {resposta === 'recusado' && <p className="motivo">As fotos e o CPF são apagados. Não dá para desfazer.</p>}
            <button type="button" className="botao" disabled={motivo.trim().length < 3 || ocupado} onClick={() => void decidir(resposta)}>{ocupado ? 'Enviando' : respostas[resposta].titulo}</button>
            <button type="button" className="texto-botao" onClick={() => setResposta(null)}>Voltar</button>
          </>}
          <Falha erro={falha} />
        </> : <>
          <h3>{filas.find((f) => f.de === c.situacao)!.nome}</h3>
          {c.motivo && <p>{c.motivo}</p>}
          {c.decisao && <p className="motivo">Por {c.decisao.por}, {quando(c.decisao.em)}</p>}
          {c.situacao === 'aprovado' && <p className="motivo">Para mudar ou pausar, use a aba Parceiros.</p>}
        </>}
      </aside>
      <dialog ref={zoom} className="ampliada" aria-label={grande?.nome} onClose={(e) => { e.stopPropagation(); setGrande(null); }}>
        {grande && <button type="button" onClick={() => zoom.current?.close()} aria-label="Fechar foto"><img src={grande.src} alt={grande.nome} /></button>}
      </dialog>
    </div>
  );
}
