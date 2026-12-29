'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { celularValido, lerCelular } from '@/dados/entrada';
import { nomeDaRede, redes, type Rede } from '@/dados/redes';
import { formatarCelular, soNumeros } from '@/dominio/area';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import { confirmarCodigo, corrigirCelular, criarConta, irPelaRede, pedirCodigo, redesNaTela, useEntrada, voltarDaRede } from '~/estado/conta';
import { useRascunho } from '~/estado/rascunho';
import { usePronto } from '~/estado/pronto';
import { useSessao } from '~/estado/sessao';
import { Icone, Simbolo } from './Icone';

type Passo = 'inicio' | 'celular' | 'codigo' | 'nome';
const ordem: Passo[] = ['inicio', 'celular', 'codigo', 'nome'];
/** Só caminhos deste site. Um link de fora não pode escolher para onde a pessoa vai depois de entrar. */
const destino = (v: string | null) => (v && /^\/(?![/\\])/.test(v) ? v : '/pedidos');

export function Entrar() {
  const router = useRouter();
  const busca = useSearchParams();
  const volta = destino(busca.get('volta')), rede = busca.get('rede');
  /** Veio do fim do pedido: só falta confirmar o celular que a pessoa já escreveu. */
  const doPedido = volta.startsWith('/agendar');
  const pronto = usePronto();
  const conta = useSessao((s) => s.conta);
  const { celular, pedido, confirmada } = useEntrada();
  const [aberto, setAberto] = useState<null | 'entrar' | 'criar'>(null);
  // Com o nome do pedido, a conta nasce sem perguntar de novo. Só pergunta se isso falhar.
  const [pedirNome, setPedirNome] = useState(false);
  const criando = doPedido && !!pedido && !pedirNome && useRascunho.getState().rascunho.contato.nome.trim().length > 1;
  /** Entrou pelo Google no meio do pedido: a visita só sai com um celular confirmado. */
  const faltaCelular = doPedido && !!conta && !conta.celular;
  const passo: Passo = !aberto ? 'inicio' : confirmada && !criando ? 'nome' : pedido || (doPedido && conta?.celular) ? 'codigo' : 'celular';

  useEffect(() => { if (pronto && conta && !faltaCelular) router.replace(volta); }, [pronto, conta, faltaCelular, router, volta]);
  const [visiveis, setVisiveis] = useState<Rede[]>([]);
  const [falhaDaRede, setFalhaDaRede] = useState('');
  useEffect(() => { void redesNaTela().then(setVisiveis); }, []);
  useEffect(() => {
    if (!pronto || !rede) return;
    history.replaceState(null, '', `/entrar?volta=${encodeURIComponent(volta)}`);
    abrir('entrar');
    (rede === 'entrou' ? voltarDaRede() : Promise.reject(new ErroApp('REDE_RECUSOU'))).catch((e) => setFalhaDaRede(mensagemDe(e)));
  }, [pronto]);
  useEffect(() => { if (pronto && doPedido && !rede) abrir('criar'); }, [pronto, doPedido]);
  // Quem já escreveu o celular no pedido não precisa escrever de novo.
  const abrir = (qual: 'entrar' | 'criar') => {
    const { contato } = useRascunho.getState().rascunho;
    if (!celular && contato.celular) useEntrada.setState({ celular: lerCelular(contato.celular) });
    setAberto(qual);
  };
  const recuar = () => { if (passo !== 'celular') corrigirCelular(); else if (doPedido) router.push(volta); else setAberto(null); };

  const comRedes = !!visiveis.length && !conta;

  return (
    <main id="conteudo" className="entrar" data-passo={passo}>
      <div className="entrar-cena" aria-hidden>
        <img src="/pecas/poltrona-marca.webp" alt="" width={1000} height={1000} />
      </div>
      <div className="entrar-painel">
        <div className="trilho" style={{ transform: `translateX(${-100 * ordem.indexOf(passo)}%)` }}>
          <section inert={passo !== 'inicio'} className="boas">
            <h1 className="entrar-marca"><Simbolo altura={66} /><span>Eco Jato</span></h1>
            <button className="botao largo" onClick={() => abrir('entrar')}>Entrar</button>
            <button className="botao vazado largo" onClick={() => abrir('criar')}>Criar conta</button>
            <Link className="texto-botao" href={volta === '/pedidos' ? '/' : volta}>Continuar sem conta</Link>
          </section>
          <Etapa ativa={passo === 'celular'} recuar={recuar} titulo={faltaCelular ? 'Falta só o seu celular' : doPedido && comRedes ? 'Entre para enviar o pedido' : doPedido ? 'Confirme seu celular' : aberto === 'criar' ? 'Oi! Vamos criar sua conta' : 'Que bom te ver de novo'}
            apoio={faltaCelular ? 'É por ele que a gente combina a visita. Seu pedido está guardado.' : doPedido && comRedes ? 'Ele está guardado. Escolha como entrar.' : doPedido ? 'A gente manda um código. Seu pedido está guardado.' : undefined} botao="Receber código" pode={celularValido(celular)} enviar={pedirCodigo}>
            {comRedes && <Redes visiveis={visiveis} volta={volta} falha={falhaDaRede} avisar={setFalhaDaRede} />}
            <Campo rotulo="Celular com DDD" valor={formatarCelular(celular)} mudar={(t) => useEntrada.setState({ celular: lerCelular(t) })} tipo="tel" completar="tel-national" ativa={passo === 'celular' && !comRedes} />
            {doPedido && <p className="espera">O número vira sua conta, para acompanhar o pedido. Ao continuar, você aceita como cuidamos dos seus dados. <Link href="/privacidade">Ler</Link></p>}
          </Etapa>
          <Codigo ativa={passo === 'codigo'} recuar={recuar} doPedido={doPedido} semNome={() => setPedirNome(true)} />
          <Nome ativa={passo === 'nome'} recuar={recuar} />
        </div>
      </div>
    </main>
  );
}

function Redes({ visiveis, volta, falha, avisar }: { visiveis: Rede[]; volta: string; falha: string; avisar: (t: string) => void }) {
  const [indo, setIndo] = useState(false);
  const ir = async (r: Rede) => {
    setIndo(true);
    avisar('');
    try { await irPelaRede(r, volta); } catch (e) { avisar(e instanceof ErroApp && e.codigo === 'REDE_DESLIGADA' ? `Entrar com ${nomeDaRede(r)} ainda não está ligado. Use o celular.` : mensagemDe(e)); } finally { setIndo(false); }
  };
  return (
    <div className="redes">
      <div role="group" aria-label="Entrar com uma conta que você já tem">
        {redes.filter((r) => visiveis.includes(r.rede)).map((r) => (
          <button key={r.rede} type="button" disabled={indo} onClick={() => void ir(r.rede)} aria-label={`Entrar com ${r.nome}`}>
            <svg viewBox={r.quadro} width="22" height="22" aria-hidden>{r.tracos.map(([d, cor]) => <path key={d} d={d} fill={cor ?? 'currentColor'} />)}</svg>
            <span>{r.nome}</span>
          </button>
        ))}
      </div>
      {falha && <p className="erro" role="alert">{falha}</p>}
      <p className="ou"><span>ou</span></p>
    </div>
  );
}

function Codigo({ ativa, recuar, doPedido, semNome }: { ativa: boolean; recuar: () => void; doPedido: boolean; semNome: () => void }) {
  const { celular, pedido } = useEntrada();
  const [codigo, setCodigo] = useState('');
  const [falta, setFalta] = useState(0);
  const [falha, setFalha] = useState('');
  useEffect(() => {
    if (!pedido) return setCodigo('');
    const contar = () => setFalta(Math.max(0, Math.ceil((Date.parse(pedido.reenviarEm) - Date.now()) / 1000)));
    contar();
    const r = setInterval(contar, 1000);
    return () => clearInterval(r);
  }, [pedido]);
  return (
    <Etapa ativa={ativa} recuar={recuar} titulo="Qual é o código?" apoio={`Enviado ${pedido?.canal === 'whatsapp' ? 'pelo WhatsApp ' : ''}para o número com final ${celular.slice(-4)}.`} botao="Confirmar" pode={codigo.length === 6}
      enviar={async () => {
        const entrou = await confirmarCodigo(codigo).catch((e) => { setCodigo(''); throw e; });
        // No pedido, o nome já foi escrito na etapa de contato.
        const { nome } = useRascunho.getState().rascunho.contato;
        if (!entrou && doPedido && nome.trim().length > 1) await criarConta(nome).catch(semNome);
      }}
      depois={<>{falta ? <p className="espera">Outro código em {falta} s</p> : <button type="button" className="texto-botao" onClick={() => { setCodigo(''); setFalha(''); pedirCodigo().catch((e) => setFalha(mensagemDe(e))); }}>Mandar outro código</button>}{falha && <p className="erro" role="alert">{falha}</p>}</>}>
      <Campo rotulo="Código de 6 números" valor={codigo} mudar={(t) => setCodigo(soNumeros(t, 6))} tipo="codigo" completar="one-time-code" ativa={ativa} />
      {pedido?.canal === 'whatsapp' && <p className="espera">Não chegou? Veja se este número tem WhatsApp.</p>}
    </Etapa>
  );
}
function Nome({ ativa, recuar }: { ativa: boolean; recuar: () => void }) {
  const [nome, setNome] = useState('');
  useEffect(() => { if (ativa) setNome((n) => n || useRascunho.getState().rascunho.contato.nome); }, [ativa]);
  return (
    <Etapa ativa={ativa} recuar={recuar} titulo="Como a gente te chama?" botao="Criar conta" pode={nome.trim().length > 1} enviar={() => criarConta(nome)}>
      <Campo rotulo="Seu nome" valor={nome} mudar={setNome} tipo="text" completar="name" ativa={ativa} />
      <p className="espera">Ao criar a conta, você aceita como cuidamos dos seus dados. <Link href="/privacidade">Ler</Link></p>
    </Etapa>
  );
}

function Etapa({ ativa, recuar, titulo, apoio, botao, pode, enviar, depois, children }: {
  ativa: boolean; recuar: () => void; titulo: string; apoio?: string; botao: string; pode: boolean; enviar: () => Promise<unknown>; depois?: React.ReactNode; children: React.ReactNode;
}) {
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  useEffect(() => { if (!ativa) setErro(''); }, [ativa]);
  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (!pode || indo) return;
    setIndo(true);
    setErro('');
    try { await enviar(); } catch (x) { setErro(x instanceof ErroApp ? x.message : mensagemDe(x)); } finally { setIndo(false); }
  };
  return (
    <section inert={!ativa}>
      <button type="button" className="redondo claro recuar" onClick={recuar} aria-label="Voltar"><Icone nome="esquerda" /></button>
      <h2>{titulo}</h2>
      {apoio && <p className="apoio">{apoio}</p>}
      <form onSubmit={mandar} noValidate>
        {children}
        <p className="erro" role="alert">{erro}</p>
        <button className="botao largo" disabled={!pode || indo}>{indo ? 'Um instante' : botao}</button>
        {depois}
      </form>
    </section>
  );
}
function Campo({ rotulo, valor, mudar, tipo, completar, ativa }: { rotulo: string; valor: string; mudar: (t: string) => void; tipo: 'tel' | 'text' | 'codigo'; completar: string; ativa: boolean }) {
  const campo = useRef<HTMLInputElement>(null);
  // O foco só chega quando o painel já parou, para a página não pular.
  useEffect(() => {
    if (!ativa) return;
    const t = setTimeout(() => campo.current?.focus({ preventScroll: true }), 420);
    return () => clearTimeout(t);
  }, [ativa]);
  return (
    <label className="campo">
      <span>{rotulo}</span>
      <input ref={campo} className={tipo === 'codigo' ? 'codigo' : undefined} type={tipo === 'tel' ? 'tel' : 'text'} inputMode={tipo === 'text' ? 'text' : 'numeric'} autoComplete={completar} maxLength={60} value={valor} onChange={(e) => mudar(e.target.value)} />
    </label>
  );
}
