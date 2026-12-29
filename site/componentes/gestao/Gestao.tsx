'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { dataLocal, horaDe, nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { formatarCelular, formatarCep } from '@/dominio/area';
import { nomeDoAssunto } from '@/dominio/assuntos';
import { descreverPeca, nomeDoSinal, nomeDoTecido } from '@/dominio/catalogo';
import { ErroApp } from '@/dominio/erro';
import { formatarReais, lerReais, textoDoValor } from '@/dominio/estimativa';
import { descontoDoCombo, orcar } from '@/dominio/precos';
import { encerrado, textoDaSituacao } from '@/dominio/situacao';
import type { Pedido, Situacao } from '@/dominio/tipos';
import { nomeDoMeio } from '@/financeiro/nomes';
import { textoKm } from '@/parceiros/dominio/regras';
import { useConsulta } from '~/estado/consulta';
import { gestao, type PedidoDaGestao, type RedeDoPedido } from '~/estado/gestao';
import { usePronto } from '~/estado/pronto';
import { useSessao } from '~/estado/sessao';
import { Aviso, Campo, Espera, Falha } from '../Campos';
import { Icone, Simbolo, type NomeIcone } from '../Icone';
import { Miniatura } from '../Pecas';
import { Aprovacoes } from './Aprovacoes';
import { Contas } from './Contas';
import { Inicio } from './Inicio';
import { Pagamentos } from './Pagamentos';
import { Parceiros } from './Parceiros';

const MINUTO = 60_000;
const comCliente = ({ rede }: PedidoDaGestao) => rede?.vez === 'cliente_escolher' || rede?.vez === 'cliente_aprovar';
const pedeMudanca = ({ pedido: p, rede }: PedidoDaGestao) => p.situacao === 'confirmado' && !!rede?.mudanca;
const grupos: { titulo: string; tem: (x: PedidoDaGestao) => boolean }[] = [
  { titulo: 'Esperando você', tem: (x) => (['enviado', 'em_analise'].includes(x.pedido.situacao) && !comCliente(x)) || pedeMudanca(x) },
  { titulo: 'Esperando o cliente', tem: (x) => x.pedido.situacao === 'orcamento_enviado' || (x.pedido.situacao === 'enviado' && comCliente(x)) },
  { titulo: 'Visitas marcadas', tem: (x) => !pedeMudanca(x) && ['confirmado', 'a_caminho', 'no_local', 'em_andamento'].includes(x.pedido.situacao) },
  { titulo: 'Falta receber', tem: ({ pedido: p, recebido }) => p.situacao === 'concluido' && !recebido },
  { titulo: 'Encerrados', tem: ({ pedido: p, recebido }) => encerrado(p.situacao) && (p.situacao !== 'concluido' || !!recebido) },
];
const proxima: Partial<Record<Situacao, [Situacao, string]>> = {
  confirmado: ['a_caminho', 'Saiu para a visita'], a_caminho: ['no_local', 'Chegou'], no_local: ['em_andamento', 'Começou a limpeza'], em_andamento: ['concluido', 'Terminou'],
};
const porDia = (a: PedidoDaGestao, b: PedidoDaGestao) => a.pedido.horario.data.localeCompare(b.pedido.horario.data) || a.pedido.horario.inicio - b.pedido.horario.inicio;

export type Aba = 'inicio' | 'pedidos' | 'aprovacoes' | 'parceiros' | 'pagamentos' | 'contas';
const abas: { de: Aba; nome: string; titulo: string; icone: NomeIcone }[] = [
  { de: 'inicio', nome: 'Início', titulo: 'Início', icone: 'casa' }, { de: 'pedidos', nome: 'Pedidos', titulo: 'Pedidos', icone: 'pedidos' }, { de: 'aprovacoes', nome: 'Aprovar', titulo: 'Aprovações', icone: 'escudo' },
  { de: 'parceiros', nome: 'Parceiros', titulo: 'Parceiros', icone: 'grupo' }, { de: 'pagamentos', nome: 'Pagar', titulo: 'Pagar parceiros', icone: 'carteira' }, { de: 'contas', nome: 'Contas', titulo: 'Exclusão de contas', icone: 'saida' },
];
const buscarTudo = async () => {
  if (!useSessao.getState().conta) return null;
  const [pedidos, candidaturas, parceiros, exclusoes, pagamentos] = await Promise.all([gestao.lista(), gestao.candidaturas(), gestao.parceiros(), gestao.exclusoes(), gestao.pagamentos()]);
  return { pedidos, candidaturas, parceiros, exclusoes, pagamentos };
};
export type Tudo = NonNullable<Awaited<ReturnType<typeof buscarTudo>>>;

/** O painel dos donos. Só abre para os celulares da empresa; o servidor confere a cada chamada. */
export function Gestao() {
  const pronto = usePronto();
  const conta = useSessao((s) => s.conta);
  const { dados, erro, carregando, recarregar } = useConsulta(buscarTudo);
  useEffect(() => { const r = setInterval(() => document.visibilityState === 'visible' && recarregar(), MINUTO); return () => clearInterval(r); }, [recarregar]);
  const [aba, setAba] = useState<Aba>('inicio');
  const [alvo, setAlvo] = useState<string | null>(null);
  const novos = dados?.pedidos.filter(grupos[0].tem) ?? [], paraAnalisar = dados?.candidaturas.filter((c) => c.situacao === 'em_analise') ?? [];
  const esperando: Record<Aba, number> = { inicio: 0, pedidos: novos.length, aprovacoes: paraAnalisar.length, parceiros: 0, pagamentos: (dados?.pagamentos.abertos.length ?? 0) + (dados?.pagamentos.idas.length ?? 0), contas: dados?.exclusoes.length ?? 0 };
  const total = esperando.pedidos + esperando.aprovacoes + esperando.pagamentos + esperando.contas;
  // O número na aba avisa mesmo com outra página na frente.
  useEffect(() => { document.title = `${total ? `(${total}) ` : ''}Gestão | Eco Jato`; }, [total]);

  const deFora = erro instanceof ErroApp && erro.codigo === 'NAO_ENCONTRADO';
  if (pronto && (!conta || deFora)) {
    return (
      <main id="conteudo" className="moldura gestao"><div className="vazio"><h1>{conta ? 'Esta conta não é da gestão' : 'Gestão da Eco Jato'}</h1>
        <p>{conta ? `Você entrou como ${conta.nome}. Use o celular de um dos donos.` : 'Só os donos entram aqui, com o próprio celular.'}</p>
        {process.env.NODE_ENV === 'development' && <p>Neste computador: celular 84 90000-0001 ou 84 90000-0005, código 123456.</p>}
        <Link className="botao" href={conta ? '/conta' : '/entrar?volta=/gestao'}>{conta ? 'Trocar de conta' : 'Entrar'}</Link></div></main>
    );
  }
  const ir = (para: Aba, id: string | null = null) => { setAba(para); setAlvo(id); window.scrollTo({ top: 0 }); };
  return (
    <main id="conteudo" className="painel">
      <nav className="lateral" aria-label="Gestão">
        <span className="lateral-marca"><Simbolo claro altura={34} /></span>
        {abas.map((a) => (
          <button key={a.de} type="button" aria-current={aba === a.de ? 'page' : undefined} onClick={() => ir(a.de)}>
            <span><Icone nome={a.icone} />{esperando[a.de] > 0 && <b><span className="so-leitor">, esperando: </span>{esperando[a.de]}</b>}</span>{a.nome}
          </button>
        ))}
        <Link className="lateral-fim" href="/conta"><span><Icone nome="pessoa" /></span>Conta</Link>
      </nav>
      <div className="gestao painel-tela" key={aba}>
        <header><h1>{abas.find((a) => a.de === aba)!.titulo}</h1><button type="button" className="texto-botao" disabled={carregando} onClick={recarregar}>{carregando ? 'Atualizando' : 'Atualizar'}</button></header>
        <Falha erro={erro} tentar={recarregar} />
        {!dados && !erro && <Espera altura={320} />}
        {dados && aba === 'inicio' && <Inicio nome={conta?.nome ?? ''} tudo={dados} novos={novos} paraAnalisar={paraAnalisar} total={total} ir={ir} />}
        {dados && aba === 'aprovacoes' && <Aprovacoes carregando={carregando} recarregar={recarregar} dados={dados.candidaturas} inicial={alvo} />}
        {dados && aba === 'contas' && <Contas lista={dados.exclusoes} recarregar={recarregar} verPedidos={() => ir('pedidos')} />}
        {dados && aba === 'pagamentos' && <Pagamentos dados={dados.pagamentos} recarregar={recarregar} />}
        {aba === 'parceiros' && <Parceiros />}
        {dados && aba === 'pedidos' && <>
          {!dados.pedidos.length && <div className="vazio"><h2>Nenhum pedido ainda</h2></div>}
          {grupos.map((g) => {
            const lista = dados.pedidos.filter(g.tem);
            if (g.titulo !== 'Encerrados') lista.sort(porDia);
            return lista.length > 0 && <section key={g.titulo}><h2>{g.titulo} ({lista.length})</h2><div className="gestao-lista">{lista.map((x) => <Cartao key={x.pedido.id} x={x} recarregar={recarregar} />)}</div></section>;
          })}
        </>}
      </div>
    </main>
  );
}

function Cartao({ x: { pedido: p, confirmado, recebido, rede }, recarregar }: { x: PedidoDaGestao; recarregar: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const [cancelando, setCancelando] = useState(false);
  const agir = async (acao: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(true);
    setFalha(null);
    try { await acao(); setCancelando(false); } catch (e) { setFalha(e); }
    setOcupado(false);
    recarregar();
  };
  const e = p.endereco, onde = [`${e.rua}, ${e.numero}`, e.complemento, e.bairro, e.cidade, formatarCep(e.cep)].filter(Boolean).join(', ');
  const daTabela = p.valor.tipo === 'definido' && p.valor.origem === 'tabela';
  const analise = ['enviado', 'em_analise'].includes(p.situacao), segue = proxima[p.situacao];
  const duvidas = p.ajudas.filter((a) => !a.respondida);
  return (
    <article className="cartao">
      <header><div><h3>{nomeDoDia(p.horario.data, new Date())}</h3><p>{textoDaJanela(p.horario)}</p></div><span>{p.numero}</span></header>
      {!analise && <p>{textoDaSituacao[p.situacao].titulo}</p>}
      <p><b>{p.contato.nome}</b><br /><a href={`https://wa.me/55${p.contato.celular}`} target="_blank" rel="noreferrer">{formatarCelular(p.contato.celular)}, WhatsApp</a>{!confirmado && <><br />Este número não foi confirmado por código.</>}</p>
      <p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(onde)}`} target="_blank" rel="noreferrer">{onde}</a></p>
      <ul>
        {p.pecas.map((y) => (
          <li key={y.id}><b>{y.quantidade > 1 && `${y.quantidade}× `}{descreverPeca(y)}</b>
            <p className="motivo">{[nomeDoTecido(y), ...y.sinais.map((s) => nomeDoSinal[s]), y.semFoto === 'pessoa' && 'Avaliar na visita', y.tipo !== 'outro' && y.descricao].filter(Boolean).join('. ')}</p>
            {y.fotos.length > 0 && <div className="fotos-linha">{y.fotos.map((f, i) => <Miniatura key={f.id} foto={f} nome={`${descreverPeca(y)}, foto ${i + 1}`} />)}</div>}</li>
        ))}
      </ul>
      <p><b>{textoDoValor(p.valor)}</b>{p.valor.tipo === 'definido' && !!p.valor.desconto && `, já com ${formatarReais(p.valor.desconto)} de desconto`}</p>
      {duvidas.map((a) => (
        <div key={a.id} className="pedido-ajuda"><p><b>Pediu ajuda: {nomeDoAssunto(a.assunto)}</b>{a.texto && <><br />{a.texto}</>}</p><button type="button" className="texto-botao" disabled={ocupado} onClick={() => void agir(() => gestao.responder(p.id, a.id))}>Já respondi</button></div>
      ))}
      <Falha erro={falha} />
      {analise && (rede ? rede.vez === 'gestao_confirmar' && !rede.mudanca && p.valor.tipo !== 'definido' : !daTabela) && <DarValor p={p} ocupado={ocupado} mandar={(precos, combo) => void agir(() => gestao.mandarValor(p.id, precos, combo))} />}
      {rede && !encerrado(p.situacao) && <DaRede p={p} rede={rede} ocupado={ocupado} agir={agir} />}
      {analise && (rede ? rede.vez === 'gestao_confirmar' && !rede.mudanca && p.valor.tipo === 'definido' : daTabela) && <button type="button" className="botao largo" disabled={ocupado} onClick={() => void agir(() => gestao.confirmar(p.id))}>Confirmar visita</button>}
      {segue && <button type="button" className="botao largo" disabled={ocupado} onClick={() => void agir(() => gestao.avancar(p.id, segue[0]))}>{segue[1]}</button>}
      {p.situacao === 'concluido' && (recebido
        ? <p>Recebido, {nomeDoMeio[recebido.meio]}. <button type="button" className="texto-botao" disabled={ocupado} onClick={() => void agir(() => gestao.receber(p.id, null))}>Desfazer</button></p>
        : <div className="acoes"><button type="button" className="botao" disabled={ocupado} onClick={() => void agir(() => gestao.receber(p.id, 'pix'))}>Recebi por Pix</button><button type="button" className="botao vazado" disabled={ocupado} onClick={() => void agir(() => gestao.receber(p.id, 'cartao'))}>Recebi no cartão</button></div>)}
      {['a_caminho', 'no_local'].includes(p.situacao) && <button type="button" className="texto-botao" disabled={ocupado} onClick={() => void agir(() => gestao.avancar(p.id, 'nao_realizado'))}>A visita não aconteceu</button>}
      {(analise || ['orcamento_enviado', 'confirmado'].includes(p.situacao)) && (cancelando
        ? <Aviso tom="atencao" acao={{ titulo: 'Sim, cancelar', fazer: () => void agir(() => gestao.cancelar(p.id)) }}>Cancelar este pedido? Avise o cliente antes.</Aviso>
        : <button type="button" className="texto-botao cancelar" onClick={() => setCancelando(true)}>Cancelar pedido</button>)}
    </article>
  );
}

/** O parceiro ainda responde pela empresa: ela fala com ele e marca aqui. Nada do cliente vai na mensagem. */
function DaRede({ p, rede, ocupado, agir }: { p: Pedido; rede: RedeDoPedido; ocupado: boolean; agir: (f: () => Promise<unknown>) => Promise<void> }) {
  const [saindo, setSaindo] = useState(false);
  const q = rede.parceiro, nome = q?.nome.split(' ')[0] ?? '', h = rede.mudanca ?? p.horario;
  const pergunta = `Oi, ${nome}! ${rede.mudanca ? 'O cliente pediu para mudar o horário desta visita' : 'Tem um pedido pela Eco Jato'}: ${p.pecas.map((y) => `${y.quantidade > 1 ? `${y.quantidade}× ` : ''}${descreverPeca(y)}`).join('; ')}. ${nomeDoDia(h.data, new Date())}, chegada ${textoDaJanela(h)}, em ${p.endereco.bairro}, ${p.endereco.cidade}. Você pode ir?`;
  const esperando = rede.vez === 'parceiro' || !!rede.mudanca;
  return (
    <div className="da-rede">
      {q && <p><b>{esperando ? `Falta a resposta de ${q.nome}` : rede.vez === 'cliente_aprovar' ? `${q.nome} pode ir` : `Quem vai: ${q.nome}`}</b>
        {rede.mudanca && <><br />Novo horário pedido: {nomeDoDia(h.data, new Date()).toLowerCase()}, {textoDaJanela(h)}. Vale o atual até você responder.</>}
        {esperando && rede.venceEm && <><br />Responda até {nomeDoDia(dataLocal(new Date(rede.venceEm)), new Date()).toLowerCase()}, {horaDe(rede.venceEm)}.</>}
        {rede.vez === 'cliente_aprovar' && <><br />Falta o cliente aprovar, na página do pedido.</>}
        {rede.divisao && <><br />{nome} recebe {formatarReais(rede.divisao.parceiro)}. Fica com a Eco Jato: {formatarReais(rede.divisao.empresa)}.</>}
        {esperando && p.valor.tipo !== 'definido' && <><br />Depois da resposta, você envia o orçamento para o cliente aprovar.</>}
        <br /><a href={`https://wa.me/55${q.celular}${esperando ? `?text=${encodeURIComponent(pergunta)}` : ''}`} target="_blank" rel="noreferrer">{esperando ? `Perguntar a ${nome} pelo WhatsApp` : `WhatsApp de ${nome}`}</a></p>}
      {esperando && <div className="acoes"><button type="button" className="botao" disabled={ocupado} onClick={() => void agir(() => gestao.parceiroRespondeu(p.id, true))}>{nome} pode ir</button><button type="button" className="botao vazado" disabled={ocupado} onClick={() => void agir(() => gestao.parceiroRespondeu(p.id, false))}>{nome} não pode</button></div>}
      {rede.vez === 'cliente_escolher' && <p><b>Sem ninguém para esta visita</b><br />O cliente vai escolher outra pessoa. Se preferir, sua equipe assume.</p>}
      {rede.vez === 'gestao_distribuir' && <Distribuir p={p} ocupado={ocupado} agir={agir} />}
      {['gestao_distribuir', 'cliente_escolher'].includes(rede.vez) && <button type="button" className="botao vazado" disabled={ocupado} onClick={() => void agir(() => gestao.nossaEquipe(p.id))}>Nossa equipe vai</button>}
      {!rede.mudanca && ['confirmado', 'gestao_confirmar'].includes(rede.vez) && ['enviado', 'confirmado'].includes(p.situacao) && (saindo
        ? <Aviso tom="atencao" acao={{ titulo: 'Sim, trocar', fazer: () => void agir(() => gestao.parceiroDesistiu(p.id)) }}>{nome} não pode mais ir? O pedido fica sem ninguém até alguém aceitar.</Aviso>
        : <button type="button" className="texto-botao" onClick={() => setSaindo(true)}>{nome} não pode mais ir</button>)}
    </div>
  );
}
function Distribuir({ p, ocupado, agir }: { p: Pedido; ocupado: boolean; agir: (f: () => Promise<unknown>) => Promise<void> }) {
  const { dados, erro } = useConsulta(() => gestao.candidatos(p.id), p.id);
  return (
    <><p><b>Sem ninguém para esta visita</b>{dados && !dados.length && <><br />Nenhum outro parceiro está livre neste horário.</>}</p><Falha erro={erro} />
      {!!dados?.length && <div className="acoes">{dados.map((q) => <button key={q.id} type="button" className="botao" disabled={ocupado} onClick={() => void agir(() => gestao.chamar(p.id, q.id))}>Chamar {q.nome}{q.km !== null && `, ${textoKm(q.km)}`}</button>)}</div>}</>
  );
}

/** Só pergunta o preço do que a tabela não sabe. */
function DarValor({ p, ocupado, mandar }: { p: Pedido; ocupado: boolean; mandar: (precos: Record<string, number>, combo: string[]) => void }) {
  const itens = orcar(p.pecas).itens, faltam = itens.filter((i) => i.estado !== 'preco');
  const [t, setT] = useState<Record<string, string>>(() => Object.fromEntries(faltam.filter((i) => i.centavos).map((i) => [i.pecaId, String(i.centavos! / 100).replace('.', ',')])));
  const [combo, setCombo] = useState(false);
  const precos = Object.fromEntries(faltam.map((i) => [i.pecaId, lerReais(t[i.pecaId] ?? '') ?? 0]));
  const completo = Object.values(precos).every((v) => v > 0);
  const soma = itens.reduce((s, i) => s + (precos[i.pecaId] ?? i.centavos ?? 0), 0);
  const varias = p.pecas.reduce((s, x) => s + x.quantidade, 0) > 1;
  return (
    <fieldset className="valores">
      <p><b>Confira o preço antes de enviar</b><br />Este pedido precisa da sua avaliação. Você pode mudar o valor.</p>
      {faltam.map((i) => { const peca = p.pecas.find((x) => x.id === i.pecaId)!; return <div key={i.pecaId}><Campo rotulo={`Preço de ${peca.quantidade > 1 ? `${peca.quantidade}× ` : ''}${descreverPeca(peca).toLowerCase()}`} inputMode="decimal" placeholder="R$ 0,00" value={t[i.pecaId] ?? ''} aoMudar={(v) => setT({ ...t, [i.pecaId]: v })} /><span className="motivo">{i.motivos.join(', ')}</span></div>; })}
      {varias && <label className="marcar"><input type="checkbox" checked={combo} onChange={(ev) => setCombo(ev.target.checked)} />Dar o combo de {descontoDoCombo}%</label>}
      <button type="button" className="botao largo" disabled={!completo || ocupado} onClick={() => mandar(precos, combo ? p.pecas.map((x) => x.id) : [])}>{completo ? `Enviar orçamento de ${formatarReais(combo ? soma - Math.round((soma * descontoDoCombo) / 100) : soma)}` : 'Escreva o preço'}</button>
      <p className="motivo">O cliente vê o valor na página do pedido e decide se aceita. Avise pelo WhatsApp.</p>
    </fieldset>
  );
}
