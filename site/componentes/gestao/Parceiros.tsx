'use client';
import { useState } from 'react';
import { dataLocal, horaCurta, nomeDoDia } from '@/dominio/agenda';
import { formatarCelular, soNumeros } from '@/dominio/area';
import { catalogo, tiposDePeca } from '@/dominio/catalogo';
import { empresa } from '@/dominio/empresa';
import type { TipoPeca } from '@/dominio/tipos';
import { bairros } from '@/parceiros/dados/bairros';
import { diasDaSemana } from '@/parceiros/dominio/nomes';
import { useConsulta } from '~/estado/consulta';
import { recortarRetrato } from '~/estado/fotos';
import { gestao, type Ficha, type ParceiroDaGestao } from '~/estado/gestao';
import '~/estado/servidor'; // o expediente do site
import { Aviso, Campo, Escolha, Espera, Falha, Folha } from '../Campos';
import { Monograma, Nota } from '../Perto';

const dias = [1, 2, 3, 4, 5, 6].filter((d) => empresa.turno(d));
const inicios = dias.flatMap((d) => empresa.turno(d)!.inicios), primeira = Math.min(...inicios), ultima = Math.max(...inicios) + 60;
const horas = Array.from({ length: (ultima - primeira) / 60 + 1 }, (_, i) => primeira + i * 60);
const distancias = [3, 5, 8, 12, 20, 30];
const tipos = tiposDePeca.map((t) => ({ valor: t, nome: catalogo[t].nome }));
const alternar = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
const vazia: Ficha = { nome: '', celular: '', sobre: '', bairro: '', cidade: '', alcanceKm: 8, especialidades: [], dias, inicio: primeira, fim: ultima, folgas: [] };
const fichaDe = ({ parceiro: q, celular }: ParceiroDaGestao): Ficha => ({
  nome: q.nome, celular, sobre: q.sobre, bairro: q.bairro, cidade: bairros.find((b) => b.nome === q.bairro && b.x === q.x && b.y === q.y)?.cidade ?? '', alcanceKm: q.alcanceKm, especialidades: q.especialidades,
  dias: q.disponibilidade.dias, inicio: q.disponibilidade.inicio, fim: q.disponibilidade.fim, folgas: [...new Set(q.disponibilidade.bloqueios.map((b) => b.data))].filter((d) => d >= dataLocal(new Date())),
});

/** Quem o cliente pode escolher. Sem ninguém aqui, a etapa de escolher não aparece no pedido. */
export function Parceiros() {
  const { dados, erro, recarregar } = useConsulta(() => gestao.parceiros());
  const [aberto, setAberto] = useState<ParceiroDaGestao | 'novo' | null>(null);
  const [falha, setFalha] = useState<unknown>(null);
  const agir = async (f: () => Promise<unknown>) => { setFalha(null); try { await f(); } catch (e) { setFalha(e); } recarregar(); };
  const fechar = () => setAberto(null);
  return (
    <section className="gestao-parceiros">
      <button type="button" className="botao" onClick={() => setAberto('novo')}>Cadastrar parceiro</button>
      <Falha erro={falha ?? erro} tentar={recarregar} />
      {!dados && !erro && <Espera altura={240} />}
      {dados && !dados.length && <p>Nenhum parceiro ainda. Enquanto for assim, o cliente não escolhe ninguém e a visita é da sua equipe.</p>}
      <div className="gestao-lista">
        {dados?.map((x) => { const q = x.parceiro, d = q.disponibilidade; return (
          <article key={q.id} className="cartao">
            <header><div className="quem"><Monograma nome={q.nome} cor={q.cor} foto={q.foto} /><div><h3>{q.nome}</h3><p>{q.pausado ? 'Pausado, não recebe pedidos' : 'Recebendo pedidos'}</p></div></div><Nota p={q} /></header>
            <p>{q.bairro}, atende até {q.alcanceKm} km<br />{d.dias.map((n) => diasDaSemana[n]).join(', ')}, chegada entre {horaCurta(d.inicio)} e {horaCurta(d.fim)}<br />{q.especialidades.map((e) => catalogo[e].nome).join(', ')}</p>
            <p>{x.visitas === 1 ? '1 visita marcada' : `${x.visitas} visitas marcadas`}, {q.servicos === 1 ? '1 serviço feito' : `${q.servicos} serviços feitos`}<br /><a href={`https://wa.me/55${x.celular}`} target="_blank" rel="noreferrer">{formatarCelular(x.celular)}, WhatsApp</a></p>
            <div className="acoes"><button type="button" className="botao" onClick={() => setAberto(x)}>Editar</button><button type="button" className="botao vazado" onClick={() => void agir(() => gestao.pausarParceiro(q.id, !q.pausado))}>{q.pausado ? 'Voltar a receber' : 'Pausar'}</button></div>
          </article>
        ); })}
      </div>
      <Folha aberta={!!aberto} titulo={aberto === 'novo' ? 'Novo parceiro' : aberto?.parceiro.nome ?? ''} fechar={fechar} larga>
        {aberto && <Formulario x={aberto === 'novo' ? null : aberto} feito={() => { fechar(); recarregar(); }} />}
      </Folha>
    </section>
  );
}

function Formulario({ x, feito }: { x: ParceiroDaGestao | null; feito: () => void }) {
  const [f, setF] = useState<Ficha>(() => (x ? fichaDe(x) : vazia));
  /** Vazio: nada mudou. Nulo: tirar a que existe. */
  const [retrato, setRetrato] = useState<string | null>('');
  const [folga, setFolga] = useState('');
  const [tentou, setTentou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const [semFoto, setSemFoto] = useState(false);
  const m = (v: Partial<Ficha>) => setF((a) => ({ ...a, ...v }));
  const erros = {
    nome: f.nome.trim().length < 3 && 'Escreva o nome', celular: f.celular.length < 10 && 'Confira o número com DDD', bairro: !f.bairro && 'Escolha o bairro',
    especialidades: !f.especialidades.length && 'Marque pelo menos uma peça', dias: !f.dias.length && 'Marque pelo menos um dia', horas: f.fim <= f.inicio && 'O fim precisa ser depois do começo',
  };
  const e = (k: keyof typeof erros) => (tentou && erros[k]) || undefined;
  const fazer = async (acao: () => Promise<unknown>) => { setOcupado(true); setFalha(null); try { await acao(); feito(); } catch (err) { setFalha(err); setOcupado(false); } };
  const salvar = () => { if (Object.values(erros).some(Boolean)) return setTentou(true); void fazer(() => gestao.salvarParceiro(x?.parceiro.id ?? '', f, retrato)); };
  const temRetrato = retrato || (retrato === '' && x?.parceiro.foto);
  return (
    <div className="ficha">
      <div className="ficha-foto">
        {retrato ? <span className="monograma"><img src={`data:image/jpeg;base64,${retrato}`} alt="" /></span> : <Monograma nome={f.nome.trim() || '?'} cor={x?.parceiro.cor ?? 0} foto={retrato === '' ? x?.parceiro.foto : undefined} />}
        <label className="botao vazado">{temRetrato ? 'Trocar foto' : 'Pôr foto'}<input type="file" accept="image/*" className="so-leitor" onChange={(ev) => { const a = ev.target.files?.[0]; ev.target.value = ''; setSemFoto(false); if (a) recortarRetrato(a).then(setRetrato, () => setSemFoto(true)); }} /></label>
        {temRetrato && <button type="button" className="texto-botao" onClick={() => setRetrato(null)}>Tirar</button>}
      </div>
      {semFoto && <p className="erro" role="alert">Não deu para abrir esta foto. Tente outra.</p>}
      <div className="ficha-par">
        <Campo rotulo="Nome que o cliente vê" value={f.nome} aoMudar={(nome) => m({ nome })} erro={e('nome')} maxLength={60} />
        <Campo rotulo="Celular, só para a empresa" type="tel" inputMode="numeric" value={formatarCelular(f.celular)} aoMudar={(v) => m({ celular: soNumeros(v, 11) })} erro={e('celular')} />
      </div>
      <Campo rotulo="Apresentação" placeholder="Opcional" value={f.sobre} aoMudar={(sobre) => m({ sobre })} maxLength={160} />
      <div className="ficha-par">
        <div className="campo"><label htmlFor="ficha-bairro">Bairro de onde sai</label>
          <select id="ficha-bairro" aria-invalid={!!e('bairro')} value={bairros.findIndex((b) => b.nome === f.bairro && b.cidade === f.cidade)} onChange={(ev) => { const b = bairros[Number(ev.target.value)]; m({ bairro: b.nome, cidade: b.cidade }); }}>
            <option value={-1} disabled>Escolher</option>{bairros.map((b, i) => <option key={`${b.nome}${b.cidade}`} value={i}>{b.nome}, {b.cidade}</option>)}
          </select>{e('bairro') && <p className="erro">{e('bairro')}</p>}</div>
        <div className="campo"><label htmlFor="ficha-km">Atende até</label>
          <select id="ficha-km" value={f.alcanceKm} onChange={(ev) => m({ alcanceKm: Number(ev.target.value) })}>{[...new Set([...distancias, f.alcanceKm])].sort((a, b) => a - b).map((k) => <option key={k} value={k}>{k} km</option>)}</select></div>
      </div>
      <Escolha titulo="O que limpa" itens={tipos} marcados={f.especialidades} aoMudar={(t: TipoPeca) => m({ especialidades: alternar(f.especialidades, t) })} />
      {e('especialidades') && <p className="erro" role="alert">{e('especialidades')}</p>}
      <Escolha titulo="Dias" itens={dias.map((d) => ({ valor: String(d), nome: diasDaSemana[d] }))} marcados={f.dias.map(String)} aoMudar={(d) => m({ dias: alternar(f.dias, Number(d)).sort() })} />
      {e('dias') && <p className="erro" role="alert">{e('dias')}</p>}
      <div className="ficha-par">
        <div className="campo"><label htmlFor="ficha-de">Chega a partir das</label><select id="ficha-de" value={f.inicio} onChange={(ev) => m({ inicio: Number(ev.target.value) })}>{horas.slice(0, -1).map((h) => <option key={h} value={h}>{horaCurta(h)}</option>)}</select></div>
        <div className="campo"><label htmlFor="ficha-ate">Última chegada até as</label><select id="ficha-ate" aria-invalid={!!e('horas')} value={f.fim} onChange={(ev) => m({ fim: Number(ev.target.value) })}>{horas.slice(1).map((h) => <option key={h} value={h}>{horaCurta(h)}</option>)}</select>{e('horas') && <p className="erro">{e('horas')}</p>}</div>
      </div>
      <div className="ficha-folga">
        <Campo rotulo="Dia de folga" type="date" min={dataLocal(new Date())} value={folga} aoMudar={setFolga} />
        <button type="button" className="botao vazado" disabled={!folga} onClick={() => { m({ folgas: [...new Set([...f.folgas, folga])].sort() }); setFolga(''); }}>Juntar folga</button>
      </div>
      {f.folgas.length > 0 && <ul className="folgas">{f.folgas.map((d) => <li key={d}>{nomeDoDia(d, new Date())}<button type="button" className="texto-botao" onClick={() => m({ folgas: f.folgas.filter((y) => y !== d) })}>Tirar</button></li>)}</ul>}
      <Falha erro={falha} />
      <button type="button" className="botao largo" disabled={ocupado} onClick={salvar}>{x ? 'Salvar' : 'Cadastrar'}</button>
      {tentou && Object.values(erros).some(Boolean) && <p className="erro" role="alert">Falta completar o cadastro.</p>}
      {x && !x.usado && (apagando
        ? <Aviso tom="atencao" acao={{ titulo: 'Sim, apagar', fazer: () => void fazer(() => gestao.apagarParceiro(x.parceiro.id)) }}>Apagar este cadastro? Não dá para desfazer.</Aviso>
        : <button type="button" className="texto-botao cancelar" onClick={() => setApagando(true)}>Apagar cadastro</button>)}
    </div>
  );
}
