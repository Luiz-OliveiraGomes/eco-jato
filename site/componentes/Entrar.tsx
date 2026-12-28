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
  const pronto = usePronto();
  const conta = useSessao((s) => s.conta);
  const { celular, pedido, confirmada } = useEntrada();
  const [aberto, setAberto] = useState<null | 'entrar' | 'criar'>(null);
  const passo: Passo = !aberto ? 'inicio' : confirmada ? 'nome' : pedido ? 'codigo' : 'celular';

  useEffect(() => { if (pronto && conta) router.replace(volta); }, [pronto, conta, router, volta]);
  const [visiveis, setVisiveis] = useState<Rede[]>([]);
  const [falhaDaRede, setFalhaDaRede] = useState('');
  useEffect(() => { void redesNaTela().then(setVisiveis); }, []);
  useEffect(() => {
    if (!pronto || !rede) return;
    history.replaceState(null, '', `/entrar?volta=${encodeURIComponent(volta)}`);
    setAberto('entrar');
    (rede === 'entrou' ? voltarDaRede() : Promise.reject(new ErroApp('REDE_RECUSOU'))).catch((e) => setFalhaDaRede(mensagemDe(e)));
  }, [pronto]);
  // Quem já escreveu o celular no pedido não precisa escrever de novo.
  const abrir = (qual: 'entrar' | 'criar') => {
    const { contato } = useRascunho.getState().rascunho;
    if (!celular && contato.celular) useEntrada.setState({ celular: lerCelular(contato.celular) });
    setAberto(qual);
  };
  const recuar = () => { if (passo === 'celular') setAberto(null); else corrigirCelular(); };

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
          <Etapa ativa={passo === 'celular'} recuar={recuar} titulo={aberto === 'criar' ? 'Oi! Vamos criar sua conta' : 'Que bom te ver de novo'}
            botao="Receber código" pode={celularValido(celular)} enviar={pedirCodigo}>
            {!!visiveis.length && <Redes visiveis={visiveis} volta={volta} falha={falhaDaRede} avisar={setFalhaDaRede} />}
            <Campo rotulo="Celular com DDD" valor={formatarCelular(celular)} mudar={(t) => useEntrada.setState({ celular: lerCelular(t) })} tipo="tel" completar="tel-national" ativa={passo === 'celular' && !visiveis.length} />
          </Etapa>
          <Codigo ativa={passo === 'codigo'} recuar={recuar} />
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

function Codigo({ ativa, recuar }: { ativa: boolean; recuar: () => void }) {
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
    <Etapa ativa={ativa} recuar={recuar} titulo="Qual é o código?" apoio={`Enviado para o número com final ${celular.slice(-4)}.`} botao="Confirmar" pode={codigo.length === 6}
      enviar={() => confirmarCodigo(codigo).catch((e) => { setCodigo(''); throw e; })}
      depois={<>{falta ? <p className="espera">Outro código em {falta} s</p> : <button type="button" className="texto-botao" onClick={() => { setCodigo(''); setFalha(''); pedirCodigo().catch((e) => setFalha(mensagemDe(e))); }}>Mandar outro código</button>}{falha && <p className="erro" role="alert">{falha}</p>}</>}>
      <Campo rotulo="Código de 6 números" valor={codigo} mudar={(t) => setCodigo(soNumeros(t, 6))} tipo="codigo" completar="one-time-code" ativa={ativa} />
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
