'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { formatarCelular, formatarCep, soNumeros } from '@/dominio/area';
import { descreverPeca, tiposDePeca } from '@/dominio/catalogo';
import { ErroApp } from '@/dominio/erro';
import { perderHorario, removerPeca, validarContato } from '@/dominio/rascunho';
import type { Contato as TipoContato, Peca, TipoPeca } from '@/dominio/tipos';
import { bairros } from '@/parceiros/dados/bairros';
import { acharBairro } from '@/parceiros/dominio/regras';
import { chaveDe, diasDaEscolha, enviarPedido, escolhaServe, escolherPessoa, horarioAindaLivre, juntarCombo, nomeDoPasso, ondeDe, passoQueFalta, passos, incompleta, comecarPeca, useTemQuemAtenda, useValor, type Passo } from '~/estado/pedido';
import { usePronto } from '~/estado/pronto';
import { useRascunho } from '~/estado/rascunho';
import { useSessao } from '~/estado/sessao';
import { Agenda } from '../Agenda';
import { Aviso, Campo, Espera, Falha } from '../Campos';
import { Icone } from '../Icone';
import { Pagina } from '../Pagina';
import { ImagemDaPeca } from '../Pecas';
import { Pessoas } from '../Pessoas';
import { Valor, ValorCurto } from '../Valor';
import { Local } from './Local';
import { Pecas } from './Pecas';

const titulos: Record<Passo, string> = { pecas: 'O que vamos limpar?', local: 'Qual é o endereço?', quem: 'Quem vai limpar?', horario: 'Qual horário?', contato: 'Com quem a gente fala?', revisao: 'Tudo certo?' };
const faltando: Record<Passo, string> = { pecas: 'Complete cada peça', local: 'Complete o endereço', quem: 'Escolha uma opção', horario: 'Escolha um horário', contato: 'Complete os dados', revisao: '' };

export function Agendar() {
  const router = useRouter();
  const busca = useSearchParams();
  const pronto = usePronto();
  const { rascunho: r, escolha, desejo, alterar } = useRascunho();
  const { dados: temAlguem, erro: semResposta, recarregar } = useTemQuemAtenda(r);
  // Peça ainda sem resposta não conta no valor nem no resumo.
  const prontas = useProntas(r.pecas);
  const valor = useValor({ ...r, pecas: prontas });
  const topo = useRef<HTMLDivElement>(null);
  const [tentou, setTentou] = useState(false);

  // Veio da página inicial tocando em uma peça ou no combo: já entra no pedido, uma vez só.
  const tipo = busca.get('peca') as TipoPeca | null;
  const combo = busca.has('combo');
  const juntou = useRef(false);
  useEffect(() => {
    if (!pronto || !(tipo || combo) || juntou.current) return;
    juntou.current = true;
    if (combo) juntarCombo();
    else if (tipo && tiposDePeca.includes(tipo) && !useRascunho.getState().rascunho.pecas.some((p) => p.tipo === tipo)) comecarPeca(tipo);
    router.replace('/agendar', { scroll: false });
  }, [pronto, tipo, combo, router]);

  // Sem ninguém da rede por perto, quem vai é a própria Eco Jato: não há o que escolher.
  const soEco = temAlguem === false;
  useEffect(() => { if (soEco && escolha?.modo !== 'eco') useRascunho.setState({ escolha: { modo: 'eco' } }); }, [soEco, escolha]);

  const lista = passos.filter((p) => p !== 'quem' || !soEco);
  const falta = passoQueFalta(r, escolha);
  const pedido = (busca.get('etapa') as Passo) ?? 'pecas';
  // Já estava na etapa quando a resposta chegou: segue para o horário.
  const quer = pedido === 'quem' && soEco ? 'horario' : lista.includes(pedido) ? pedido : 'pecas';
  // Não dá para pular uma parte incompleta escrevendo o endereço da página.
  const passo = passos.indexOf(quer) > passos.indexOf(falta) ? falta : quer;
  const i = lista.indexOf(passo);
  const completo = passos.indexOf(falta) > passos.indexOf(passo) && (passo !== 'quem' || escolhaServe(escolha, r));
  const revisando = busca.get('de') === 'revisao';

  const ir = (p: Passo, de?: string) => {
    setTentou(false);
    router.push(`/agendar?etapa=${p}${de ? `&de=${de}` : ''}`, { scroll: false });
  };
  const antes = useRef(passo);
  useEffect(() => {
    if (antes.current === passo) return;
    antes.current = passo;
    scrollTo({ top: 0 });
    topo.current?.focus({ preventScroll: true });
  }, [passo]);
  // O que falta pode estar fora da tela: a página vai até lá.
  const mostrarFalta = () => requestAnimationFrame(() => {
    const e = document.querySelector<HTMLElement>('.agendar-etapa [aria-invalid="true"], .cartao-peca .erro') ?? document.querySelector<HTMLElement>('.campo-cep input');
    e?.scrollIntoView({ block: 'center' });
    if (e instanceof HTMLInputElement) e.focus({ preventScroll: true });
  });
  const seguir = () => {
    if (!completo) { setTentou(true); return mostrarFalta(); }
    ir(revisando && falta === 'revisao' ? 'revisao' : revisando ? falta : lista[i + 1]);
  };

  /** A peça que ficou pela metade sai, e o pedido anda se o resto estiver completo. */
  const seguirSem = (id: string) => {
    alterar((x) => removerPeca(x, id));
    const f = passoQueFalta(useRascunho.getState().rascunho, escolha);
    if (f === 'pecas') { setTentou(true); return mostrarFalta(); }
    ir(revisando ? f : lista[i + 1]);
  };

  const conteudo: Record<Passo, () => ReactNode> = {
    pecas: () => <Pecas tentou={tentou} seguirSem={seguirSem} />,
    local: () => <Local tentou={tentou} />,
    quem: () => <Quem />,
    horario: () => (
      <Agenda chave={`${escolha?.modo === 'escolhido' ? escolha.parceiroId : 'eco'}${chaveDe(r)}`} buscar={() => diasDaEscolha(r, escolha)} escolhido={r.horario} desejo={desejo} aoEscolher={(h) => alterar((x) => ({ ...x, horario: h }))} />
    ),
    contato: () => <Contato tentou={tentou} />,
    revisao: () => <Revisao comQuem={!soEco} ir={(p) => ir(p, 'revisao')} />,
  };

  return (
    <Pagina classe="agendar sem-menu" titulo={titulos[passo]}>
      <div ref={topo} tabIndex={-1} className="foco-do-passo"><p className="so-leitor" aria-live="polite">Etapa {i + 1} de {lista.length}: {nomeDoPasso[passo]}</p></div>
      <ol className="trilha">
        {lista.map((p, n) => (
          <li key={p}><button type="button" aria-current={p === passo ? 'step' : undefined} data-feito={n < i || undefined} disabled={passos.indexOf(p) > passos.indexOf(falta)} onClick={() => ir(p)}>{nomeDoPasso[p]}</button></li>
        ))}
      </ol>
      <div className="agendar-corpo">
        <div className="agendar-etapa" key={passo}>
          {pronto ? conteudo[passo]() : <Espera altura={320} />}
          {!!semResposta && <Falha erro={semResposta} tentar={recarregar} />}
          {passo !== 'revisao' && (
            <div className="agendar-pe">
              <ValorCurto valor={valor} pecas={prontas} />
              {i > 0 && !revisando && <button type="button" className="botao vazado" onClick={() => ir(lista[i - 1])}>Voltar</button>}
              <button type="button" className="botao" aria-disabled={!completo} onClick={seguir}>{revisando && falta === 'revisao' ? 'Pronto' : 'Continuar'}</button>
              {tentou && !completo && <p className="erro" role="alert">{faltando[passo]}</p>}
            </div>
          )}
        </div>
        <Resumo comQuem={!soEco} />
      </div>
    </Pagina>
  );
}

const useProntas = (pecas: Peca[]) => useMemo(() => pecas.filter((p) => !incompleta(p)), [pecas]);

/** O painel preto acompanha o pedido enquanto ele é montado. */
function Resumo({ comQuem }: { comQuem: boolean }) {
  const { rascunho: r, escolha } = useRascunho();
  const prontas = useProntas(r.pecas);
  const valor = useValor({ ...r, pecas: prontas });
  const linhas: [string, string][] = [];
  if (r.endereco.bairro || r.endereco.cidade) linhas.push(['Onde', [r.endereco.rua, r.endereco.bairro || r.endereco.cidade].filter(Boolean).join(', ')]);
  if (comQuem && escolha && r.endereco.cep) linhas.push(['Quem', escolha.modo === 'eco' ? 'Eco Jato escolhe' : escolha.nome]);
  if (r.horario) linhas.push(['Quando', `${nomeDoDia(r.horario.data, new Date())}, ${textoDaJanela(r.horario)}`]);
  return (
    <aside className="resumo escuro" aria-label="Seu pedido">
      <h2>Seu pedido</h2>
      <div className="resumo-cartao grao petroleo">
        {prontas.length ? <ul>{prontas.map((p) => <li key={p.id}><ImagemDaPeca tipo={p.tipo} /><span>{descreverPeca(p)}</span>{p.quantidade > 1 && <b>{p.quantidade}×</b>}</li>)}</ul> : <p>{r.pecas.length ? 'A peça entra aqui quando estiver completa' : 'Toque nas peças para começar'}</p>}
      </div>
      {linhas.length > 0 && <div className="resumo-cartao grao barro"><dl>{linhas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>}
      <div className="resumo-valor" aria-live="polite"><Valor valor={valor} pecas={prontas} /></div>
    </aside>
  );
}

function Quem() {
  const { rascunho: r, escolha, alterar } = useRascunho();
  const { dados: temAlguem } = useTemQuemAtenda(r);
  const conhecido = !!acharBairro(r.endereco.bairro, r.endereco.cidade);
  // Extremoz ainda não está no mapa: sem distância certa, quem escolhe é a Eco Jato.
  const foraDoMapa = !!r.endereco.cidade && !bairros.some((b) => b.cidade === r.endereco.cidade);
  const eco = () => {
    if (escolha?.modo !== 'eco') alterar(perderHorario);
    useRascunho.setState({ escolha: { modo: 'eco' } });
  };
  if (temAlguem === null) return <Espera altura={360} />;
  return (
    <div className="quem-vai">
      {!conhecido && !foraDoMapa && (
        <div className="campo"><label htmlFor="bairro">Seu bairro não está no nosso mapa. Qual é o mais perto?</label>
          <select id="bairro" value="" onChange={(e) => { const b = bairros[Number(e.target.value)]; alterar((x) => ({ ...x, endereco: { ...x.endereco, bairro: b.nome, cidade: b.cidade } })); }}>
            <option value="" disabled>Escolher bairro</option>
            {bairros.map((b, n) => <option key={`${b.nome}${b.cidade}`} value={n}>{b.nome}, {b.cidade}</option>)}
          </select>
        </div>
      )}
      <button type="button" className="eco-escolhe grao escuro petroleo" aria-pressed={escolha?.modo === 'eco'} onClick={eco}>
        <span><b>A Eco Jato escolhe</b><span>Você aprova o nome antes da visita</span></span><span className="redondo claro"><Icone nome={escolha?.modo === 'eco' ? 'certo' : 'mais'} /></span>
      </button>
      {!foraDoMapa && <h2>Ou escolha você</h2>}
      {!foraDoMapa && <Pessoas onde={ondeDe(r)} pecas={r.pecas} escolhida={escolha?.modo === 'escolhido' ? escolha.parceiroId : undefined} aoEscolher={escolherPessoa} />}
    </div>
  );
}

function Contato({ tentou }: { tentou: boolean }) {
  const { rascunho: r, alterar } = useRascunho();
  const confirmado = useSessao((s) => !!s.conta?.celular);
  const { contato, endereco } = r;
  const erros = tentou ? validarContato(contato, endereco) : {};
  const c = (v: Partial<TipoContato>) => alterar((x) => ({ ...x, contato: { ...x.contato, ...v } }));
  return (
    <div className="contato">
      <Campo rotulo="Nome" value={contato.nome} aoMudar={(nome) => c({ nome })} erro={erros.nome} autoComplete="name" maxLength={60} />
      <Campo rotulo="Celular com DDD" type="tel" inputMode="numeric" value={formatarCelular(contato.celular)} aoMudar={(t) => c({ celular: soNumeros(t, 11) })} erro={erros.celular} autoComplete="tel-national" />
      {!confirmado && <p>No fim, a gente manda um código para confirmar este número.</p>}
    </div>
  );
}

function Revisao({ comQuem, ir }: { comQuem: boolean; ir: (p: Passo) => void }) {
  const router = useRouter();
  const { rascunho: r, escolha, alterar, concluir } = useRascunho();
  /** Quem entrou pelo Google ainda pode não ter celular. O servidor também confere. */
  const confirmado = useSessao((s) => !!s.conta?.celular);
  const valor = useValor(r);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [perdeu, setPerdeu] = useState(false);
  const ocupado = useRef(false);

  // Confere se a data continua livre para o tamanho atual do pedido.
  useEffect(() => {
    const s = useRascunho.getState();
    // Um envio sem resposta pode ter guardado este mesmo horário para nós.
    if (!s.rascunho.horario || s.rascunho.envio === 'incerto') return;
    let vivo = true;
    horarioAindaLivre(s.rascunho, s.escolha).then((livre) => vivo && !livre && setPerdeu(true), (e) => { if (vivo && e instanceof ErroApp && e.codigo === 'PARCEIRO_INDISPONIVEL') setErro(e); });
    return () => { vivo = false; };
  }, []);

  const enviar = async () => {
    if (ocupado.current) return;
    if (!confirmado) return router.push(`/entrar?volta=${encodeURIComponent('/agendar?etapa=revisao')}`);
    ocupado.current = true;
    setEnviando(true);
    setErro(null);
    try {
      const p = await enviarPedido(r, escolha);
      router.push(`/pedidos/ver?id=${p.id}&novo=1`);
      concluir();
    } catch (e) {
      if (e instanceof ErroApp && e.codigo === 'HORARIO_OCUPADO') setPerdeu(true);
      else {
        if (e instanceof ErroApp && e.codigo === 'SEM_RESPOSTA') alterar((x) => ({ ...x, envio: 'incerto' }));
        setErro(e);
      }
      ocupado.current = false;
      setEnviando(false);
    }
  };
  const saiu = erro instanceof ErroApp && erro.codigo === 'PARCEIRO_INDISPONIVEL';
  const jaChegou = erro instanceof ErroApp && erro.codigo === 'PEDIDO_JA_ENVIADO';
  const linhas: { passo: Passo; titulo: string; apoio?: string }[] = [
    { passo: 'pecas', titulo: r.pecas.map((p) => `${p.quantidade > 1 ? `${p.quantidade}× ` : ''}${descreverPeca(p)}`).join('; ') },
    ...(comQuem ? [{ passo: 'quem' as const, titulo: escolha?.modo === 'escolhido' ? escolha.nome : 'Eco Jato escolhe quem vai' }] : []),
    { passo: 'horario', titulo: r.horario ? nomeDoDia(r.horario.data, new Date()) : 'Escolha o horário', apoio: r.horario ? `Chegada ${textoDaJanela(r.horario)}` : undefined },
    { passo: 'local', titulo: `${r.endereco.rua}, ${r.endereco.numero}`, apoio: [r.endereco.bairro, r.endereco.cidade, formatarCep(r.endereco.cep)].filter(Boolean).join(', ') },
    { passo: 'contato', titulo: r.contato.nome, apoio: formatarCelular(r.contato.celular) },
  ];
  return (
    <div className="revisao">
      {perdeu && <Aviso tom="atencao" acao={{ titulo: 'Escolher outro', fazer: () => { alterar(perderHorario); ir('horario'); } }}>Esse horário acabou de ser ocupado. O resto continua guardado.</Aviso>}
      <ul>
        {linhas.map((l, n) => <li key={n}><span><b>{l.titulo}</b>{l.apoio && <span>{l.apoio}</span>}</span><button type="button" className="redondo claro" onClick={() => ir(l.passo)} aria-label={`Mudar ${nomeDoPasso[l.passo].toLowerCase()}`}><Icone nome="editar" tamanho={20} /></button></li>)}
      </ul>
      <p className="revisao-valor"><Valor valor={valor} pecas={r.pecas} /></p>
      {jaChegou ? <Aviso tom="atencao" acao={{ titulo: 'Ver pedidos', fazer: () => { concluir(); router.push('/pedidos'); } }}>Este pedido já tinha chegado.</Aviso> : saiu ? <Aviso tom="atencao" acao={{ titulo: 'Escolher outra pessoa', fazer: () => { alterar(perderHorario); useRascunho.setState({ escolha: null }); ir('quem'); } }}>{escolha?.modo === 'escolhido' ? escolha.nome.split(' ')[0] : 'Quem atende aqui'} não está disponível agora.</Aviso> : <Falha erro={erro} />}
      <button type="button" className="botao largo" disabled={enviando || perdeu || saiu} onClick={() => void enviar()}>{enviando ? 'Enviando' : !confirmado ? 'Confirmar celular' : erro ? 'Tentar de novo' : 'Enviar pedido'}</button>
      <p className="espera-texto">{confirmado ? 'Depois do envio, a gente confere e confirma a visita com você.' : 'Falta só confirmar o número. Depois é só enviar.'}</p>
    </div>
  );
}
