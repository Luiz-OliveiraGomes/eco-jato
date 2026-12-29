'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { dataLocal, horaCurta, horaDe, nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { assuntos, nomeDoAssunto } from '@/dominio/assuntos';
import { descreverPeca } from '@/dominio/catalogo';
import { Conta } from '../Valor';
import { ErroApp } from '@/dominio/erro';
import { formatarReais, textoDoValor } from '@/dominio/estimativa';
import { podeMudar, podeRemarcar } from '@/dominio/situacao';
import type { FotoExecucao, Horario, Pedido as TipoPedido } from '@/dominio/tipos';
import { nomeDoMeio, nomeDoPagamento } from '@/financeiro/nomes';
import { textoComParceiro as textos } from '@/parceiros/dominio/nomes';
import type { Acompanhamento } from '@/parceiros/dados/servidor-parceiros';
import { useConsulta } from '~/estado/consulta';
import { repetirPecas } from '~/estado/pedido';
import { servidor } from '~/estado/servidor';
import { useSessao } from '~/estado/sessao';
import { Agenda } from '../Agenda';
import { Aviso, Campo, Escolha, Espera, Falha, Folha } from '../Campos';
import { Icone } from '../Icone';
import { Pagina } from '../Pagina';
import { LinhaDaPeca, Miniatura } from '../Pecas';
import { Monograma, Nota } from '../Perto';
import { Pessoas } from '../Pessoas';
import { Andamento } from './Pedidos';

type Aberta = null | 'cancelar' | 'remarcar' | 'ajuda' | 'avaliar' | 'trocar';
const boas = ['Pontual', 'Cuidado', 'Explicou bem', 'Bom resultado'], ruins = ['Atraso', 'Descuido', 'Faltou explicar', 'Resultado ruim'];

export function Pedido() {
  const router = useRouter();
  const busca = useSearchParams();
  const id = busca.get('id') ?? '';
  const novo = busca.get('novo') === '1';
  const temConta = useSessao((s) => !!s.conta);
  const { dados, erro, recarregar } = useConsulta(async () => {
    const [{ pedido: p, pagamento: g }, a] = await Promise.all([servidor.cliente.pedido(id), servidor.procura.acompanhar(id)]);
    return { p, a, g };
  }, id);
  const [aberta, setAberta] = useState<Aberta>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const fechar = () => { setAberta(null); setFalha(null); };

  /** Uma ação por vez. Falha deixa a folha aberta, com o que a pessoa escreveu. */
  const agir = async (acao: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(true);
    setFalha(null);
    try { await acao(); setAberta(null); } catch (e) { setFalha(e); }
    setOcupado(false);
    recarregar();
  };

  if (!dados) {
    // Link de outra conta ou sem conta: nada do pedido aparece.
    const naoEhSeu = erro instanceof ErroApp && erro.codigo === 'NAO_ENCONTRADO';
    return (
      <Pagina titulo="Pedido">
        {naoEhSeu ? <div className="vazio"><h2>{temConta ? 'Este pedido não está na sua conta' : 'Entre para ver este pedido'}</h2>{temConta ? <Link className="botao" href="/pedidos">Ver meus pedidos</Link> : <Link className="botao" href={`/entrar?volta=${encodeURIComponent(`/pedidos/ver?id=${id}`)}`}>Entrar</Link>}</div>
          : erro ? <Falha erro={erro} tentar={recarregar} /> : <Espera altura={420} />}
      </Pagina>
    );
  }
  const { p, a, g } = dados;
  const t = textos[p.situacao];
  const parado = p.situacao === 'cancelado' || p.situacao === 'nao_realizado';
  const d = p.divergencia, diferente = d && p.pecas.find((x) => x.id === d.pecaId);
  const pg = nomeDoPagamento[g.estado];
  const fotos = (pecaId: string, m: FotoExecucao['momento']) => p.execucao.fotos.filter((f) => f.pecaId === pecaId && f.momento === m).map((f) => f.foto);

  return (
    <Pagina classe="um-pedido" titulo={novo && p.situacao === 'enviado' ? 'Pedido enviado' : t.titulo} apoio={novo && p.situacao === 'enviado' ? (a && p.valor.tipo === 'definido' ? 'A gente confere com quem vai e confirma a visita com você.' : p.valor.tipo === 'definido' ? 'A gente confere e confirma a visita com você.' : 'A gente confere e manda o valor. A visita só é confirmada depois do seu aceite.') : t.apoio}>
      {!aberta && <Falha erro={falha ?? erro} />}
      <div className="pedido-corpo">
        <div className="pedido-quando grao escuro petroleo">
          <span className="bilhete-topo"><b>{nomeDoDia(p.horario.data, new Date())}</b><span>{p.numero}</span></span>
          <strong>{horaCurta(p.horario.inicio)} a {horaCurta(p.horario.fim)}</strong><span>Horário de chegada</span>
          <Andamento p={p} />
          <p>{p.endereco.rua}, {p.endereco.numero}<br />{[p.endereco.bairro, p.endereco.cidade].filter(Boolean).join(', ')}</p>
          {podeRemarcar(p.situacao) && <button type="button" className="botao claro" onClick={() => setAberta('remarcar')}>Mudar horário</button>}
        </div>

        <div className="pedido-lado">
          {p.situacao === 'orcamento_enviado' && <button type="button" className="botao largo" disabled={ocupado} onClick={() => void agir(() => servidor.cliente.aceitarOrcamento(id))}>Aceitar {textoDoValor(p.valor)}</button>}
          {d?.estado === 'aguardando_gestao' && <Aviso tom="atencao">Uma peça é diferente do pedido. Estamos revisando; nada muda sem você.</Aviso>}
          {d?.estado === 'aguardando_cliente' && diferente && d.centavos !== null && (
            <section className="cartao"><h2>A peça é diferente</h2><p>No pedido: {descreverPeca(diferente)}.<br />No local: {descreverPeca({ ...diferente, opcoes: d.opcoes })}.</p><p><b>Novo total: {formatarReais(d.centavos)}</b></p>
              <div className="lado-a-lado"><button type="button" className="botao" disabled={ocupado} onClick={() => void agir(() => servidor.cliente.responderDivergencia(id, true))}>Aceitar novo valor</button><button type="button" className="botao vazado" disabled={ocupado} onClick={() => void agir(() => servidor.cliente.responderDivergencia(id, false))}>Manter o combinado</button></div></section>
          )}
          {a && p.situacao !== 'cancelado' && <Profissional a={a} p={p} ocupado={ocupado} agir={agir} abrir={setAberta} />}

          <section className="cartao">
            <h2>{textoDoValor(p.valor)}</h2>
            <ul className="linhas-peca">{p.pecas.map((x) => <LinhaDaPeca key={x.id} peca={x}>{p.valor.tipo === 'definido' && p.valor.itens?.some((i) => i.pecaId === x.id && i.estado === 'cortesia') && <b className="cortesia">Cortesia</b>}</LinhaDaPeca>)}</ul>
            <Conta valor={p.valor} />
            {p.pecas.some((x) => x.fotos.length) && <div className="fotos-linha">{p.pecas.flatMap((x) => x.fotos.map((f, i) => <Miniatura key={f.id} foto={f} nome={`${descreverPeca(x)}, foto ${i + 1}`} />))}</div>}
          </section>

          {p.situacao === 'concluido' && (
            <section className="cartao" id="relatorio"><h2>Relatório</h2>
              {p.pecas.map((x) => {
                const [antes, depois] = [fotos(x.id, 'antes'), fotos(x.id, 'depois')];
                return <div key={x.id} className="relatorio-peca"><h3>{descreverPeca(x)}</h3>{antes.length + depois.length ? [['Antes', antes] as const, ['Depois', depois] as const].map(([n, l]) => l.length > 0 && <div key={n}><p>{n}</p><div className="fotos-linha">{l.map((f) => <Miniatura key={f.id} foto={f} nome={`${n}, ${descreverPeca(x)}`} />)}</div></div>) : <p>Sem fotos guardadas.</p>}</div>;
              })}
              {p.execucao.observacao && <p>Da equipe: {p.execucao.observacao}</p>}
              <button type="button" className="botao vazado" onClick={() => { repetirPecas(p.pecas); router.push('/agendar'); }}>Limpar de novo</button>
            </section>
          )}

          {!parado && p.valor.tipo === 'definido' && (
            <section className="cartao em-linha"><div><h2>{pg.titulo}</h2><p>{pg.apoio}{g.em && ` ${nomeDoDia(dataLocal(new Date(g.em)), new Date())}, ${horaDe(g.em)}${g.meio ? `, ${nomeDoMeio[g.meio]}` : ''}.`}</p></div><b>{g.centavos !== null && formatarReais(g.centavos)}</b></section>
          )}
          <button type="button" className="cartao em-linha" onClick={() => setAberta('ajuda')}><span><b>Ajuda com este pedido</b>{p.ajudas.length > 0 && <span>{p.ajudas.some((x) => !x.respondida) ? 'Aguardando resposta' : 'Respondida'}</span>}</span><span className="redondo"><Icone nome="ajuda" /></span></button>
          {podeMudar(p.situacao, 'cancelado', 'cliente') && <button type="button" className="texto-botao cancelar" onClick={() => setAberta('cancelar')}>Cancelar pedido</button>}
        </div>
      </div>

      <Folha aberta={aberta === 'cancelar'} titulo="Cancelar o pedido?" fechar={fechar}>
        <p>O horário será liberado para outra pessoa.</p><Falha erro={falha} />
        <div className="lado-a-lado"><button type="button" className="botao" onClick={fechar}>Manter pedido</button><button type="button" className="botao vazado perigo" disabled={ocupado} onClick={() => void agir(() => servidor.cliente.cancelar(id))}>Cancelar pedido</button></div>
      </Folha>
      <Folha aberta={aberta === 'remarcar'} titulo="Mudar horário" fechar={fechar} larga><Remarcar p={p} ocupado={ocupado} falha={falha} agir={agir} /></Folha>
      <Folha aberta={aberta === 'ajuda'} titulo="Como ajudamos?" fechar={fechar}><Ajuda p={p} ocupado={ocupado} falha={falha} agir={agir} /></Folha>
      <Folha aberta={aberta === 'avaliar'} titulo="Como foi?" fechar={fechar}><Avaliar id={id} ocupado={ocupado} falha={falha} agir={agir} /></Folha>
      <Folha aberta={aberta === 'trocar'} titulo="Escolha outra pessoa" fechar={fechar} larga><Trocar p={p} menos={a?.tentados ?? []} ocupado={ocupado} falha={falha} agir={agir} /></Folha>
    </Pagina>
  );
}

type Agir = { ocupado: boolean; falha?: unknown; agir: (f: () => Promise<unknown>) => Promise<void> };
function Profissional({ a, p, ocupado, agir, abrir }: Agir & { a: Acompanhamento; p: TipoPedido; abrir: (x: Aberta) => void }) {
  const q = a.profissional, nome = q?.nome.split(' ')[0] ?? 'Profissional';
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => { const r = setInterval(() => setAgora(Date.now()), 30_000); return () => clearInterval(r); }, []);
  const min = a.convite ? Math.max(0, Math.round((Date.parse(a.convite.venceEm) - agora) / 60_000)) : 0;
  const limite = a.convite && nomeDoDia(dataLocal(new Date(a.convite.venceEm)), new Date()).toLowerCase();
  const prazo = min ? `A resposta aparece aqui até ${limite}, ${horaDe(a.convite!.venceEm)}.` : 'Prazo encerrado';
  const falas: Record<Acompanhamento['vez'], [string, string?]> = {
    parceiro: [`Falta a resposta de ${nome}`, prazo], cliente_escolher: ['Escolha outra pessoa', 'Esta visita ficou sem profissional. Seu pedido está guardado.'], cliente_aprovar: [`${nome} pode atender`, 'Aprove para a Eco Jato confirmar.'],
    gestao_confirmar: [`${nome} aceitou`, p.situacao === 'orcamento_enviado' ? 'Aceite o valor para confirmar a visita.' : p.valor.tipo === 'definido' ? 'Falta a Eco Jato confirmar a visita.' : 'Falta a Eco Jato enviar o orçamento.'], gestao_distribuir: ['Procurando alguém para você', 'A Eco Jato está cuidando disso.'], confirmado: [q?.nome ?? ''], encerrado: [q?.nome ?? ''],
  };
  const [titulo, apoio] = falas[a.vez];
  const mudanca = a.convite?.tipo === 'remarcacao' ? a.convite : null;
  return (
    <section className="cartao profissional">
      <div className="perfil-linha">{q && <Monograma nome={q.nome} cor={q.cor} foto={q.foto} />}<div><h2>{titulo}</h2>{apoio && <p>{apoio}</p>}{q && ['confirmado', 'encerrado', 'cliente_aprovar'].includes(a.vez) && <Nota p={q} />}</div></div>
      {mudanca && <Aviso tom="atencao">Novo horário pedido: {nomeDoDia(mudanca.horario.data, new Date()).toLowerCase()}, {textoDaJanela(mudanca.horario)}. Vale o atual até a resposta.</Aviso>}
      {a.vez === 'cliente_aprovar' && <div className="lado-a-lado"><button type="button" className="botao" disabled={ocupado} onClick={() => void agir(() => servidor.procura.aprovar(p.id, true))}>Pode ser</button><button type="button" className="botao vazado" disabled={ocupado} onClick={() => void agir(() => servidor.procura.aprovar(p.id, false))}>Quero outra pessoa</button></div>}
      {a.vez === 'cliente_escolher' && <div className="lado-a-lado"><button type="button" className="botao" onClick={() => abrir('trocar')}>Escolher no mapa</button><button type="button" className="botao vazado" disabled={ocupado} onClick={() => void agir(() => servidor.procura.trocar(p.id, { modo: 'eco' }))}>Eco Jato escolhe</button></div>}
      {a.vez === 'gestao_distribuir' && <button type="button" className="botao vazado" onClick={() => abrir('trocar')}>Escolher no mapa</button>}
      {p.situacao === 'concluido' && (a.avaliacao ? <p>Sua nota: {a.avaliacao.nota}</p> : <button type="button" className="botao vazado" onClick={() => abrir('avaliar')}>Avaliar o serviço</button>)}
    </section>
  );
}
function Remarcar({ p, ocupado, falha, agir }: Agir & { p: TipoPedido }) {
  const [novo, setNovo] = useState<Horario | null>(null);
  return (
    <>
      <p>O horário atual só sai quando o novo estiver garantido: {nomeDoDia(p.horario.data, new Date()).toLowerCase()}, {textoDaJanela(p.horario)}.</p>
      <Agenda chave={`remarcar${p.id}`} buscar={() => servidor.cliente.dias(p.id)} escolhido={novo} aoEscolher={setNovo} /><Falha erro={falha} />
      <button type="button" className="botao largo" disabled={!novo || ocupado} onClick={() => void agir(() => servidor.cliente.remarcar(p.id, novo!))}>Trocar horário</button>
    </>
  );
}
function Trocar({ p, menos, ocupado, falha, agir }: Agir & { p: TipoPedido; menos: string[] }) {
  const [quem, setQuem] = useState<{ id: string; nome: string } | null>(null);
  const [h, setH] = useState<Horario | null>(null);
  if (!quem) return <Pessoas onde={p.endereco} pecas={p.pecas} menos={menos} aoEscolher={setQuem} />;
  return (
    <>
      <p>{quem.nome}. Escolha o horário.</p>
      <Agenda chave={`trocar${quem.id}`} buscar={() => servidor.procura.diasParaTrocar(p.id, quem.id)} escolhido={h} desejo={p.horario} aoEscolher={setH} /><Falha erro={falha} />
      <div className="lado-a-lado"><button type="button" className="botao vazado" onClick={() => { setQuem(null); setH(null); }}>Voltar</button><button type="button" className="botao" disabled={!h || ocupado} onClick={() => void agir(() => servidor.procura.trocar(p.id, { modo: 'escolhido', parceiroId: quem.id }, h!))}>Convidar</button></div>
    </>
  );
}
function Ajuda({ p, ocupado, falha, agir }: Agir & { p: TipoPedido }) {
  const [assunto, setAssunto] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  return (
    <>
      {p.ajudas.length > 0 && <ul className="ajudas">{p.ajudas.map((x) => <li key={x.id}><b>{nomeDoAssunto(x.assunto)}</b><span>{x.respondida ? 'Respondida' : 'Aguardando resposta'}</span></li>)}</ul>}
      <Escolha titulo="Sobre o quê?" itens={assuntos} marcados={assunto ? [assunto] : []} aoMudar={setAssunto} />
      <Campo longo rotulo="Quer contar mais?" placeholder="Opcional" value={texto} aoMudar={setTexto} maxLength={500} /><Falha erro={falha} />
      <button type="button" className="botao largo" disabled={!assunto || ocupado} onClick={() => void agir(() => servidor.cliente.pedirAjuda({ id: p.id, assunto: assunto!, texto: texto.trim() }))}>Pedir ajuda</button>
    </>
  );
}
function Avaliar({ id, ocupado, falha, agir }: Agir & { id: string }) {
  const [nota, setNota] = useState(0);
  const [marcas, setMarcas] = useState<string[]>([]);
  const [texto, setTexto] = useState('');
  return (
    <>
      <div className="estrelas" role="radiogroup" aria-label="Nota">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} de 5`} data-sim={n <= nota || undefined} onClick={() => { if ((n >= 4) !== (nota >= 4)) setMarcas([]); setNota(n); }}><Icone nome="estrela" tamanho={38} cheio={n <= nota} /></button>)}</div>
      {nota > 0 && <Escolha titulo={nota >= 4 ? 'O que foi bom?' : 'O que faltou?'} itens={(nota >= 4 ? boas : ruins).map((m) => ({ valor: m, nome: m }))} marcados={marcas} aoMudar={(m) => setMarcas(marcas.includes(m) ? marcas.filter((x) => x !== m) : [...marcas, m])} />}
      <Campo longo rotulo="Comentário" placeholder="Opcional" value={texto} aoMudar={setTexto} maxLength={280} /><Falha erro={falha} />
      <button type="button" className="botao largo" disabled={!nota || ocupado} onClick={() => void agir(() => servidor.procura.avaliar(id, { nota, marcas, texto: texto.trim() }))}>Enviar avaliação</button>
    </>
  );
}
