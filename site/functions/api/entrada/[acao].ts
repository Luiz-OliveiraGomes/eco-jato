import { criarEntrada, Recusa, type Banco } from '../../../servidor/entrada.ts';
import { criarTabelas } from '../../../servidor/esquema.ts';
import { smsPelaTwilio } from '../../../servidor/sms.ts';
import { conexaoCom, redes, type ChavesSociais, type Rede } from '../../../servidor/social.ts';

/** Configurado na Cloudflare ou, no computador, em `site/.dev.vars`. Nenhuma chave vai para o site, o app ou o repositório. */
type Ambiente = ChavesSociais & { BANCO?: Banco; SEGREDO_ENTRADA?: string; TWILIO_SID?: string; TWILIO_TOKEN?: string; TWILIO_SERVICO?: string };
type Contexto = { request: Request; env: Ambiente; params: { acao: string } };

/** Endereço de rede de casa. Publicado, o endereço nunca é um destes. */
const noComputador = (u: URL) => u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|10\.|192\.168\.)/.test(u.hostname);
const nomeDoCookie = (u: URL) => (noComputador(u) ? 'eco' : '__Host-eco');
const cookie = (u: URL, v: string, dias: number) => `${nomeDoCookie(u)}=${v}; Path=/; Max-Age=${dias * 86_400}; HttpOnly; SameSite=Strict${noComputador(u) ? '' : '; Secure'}`;
/** Prende a ida à rede ao navegador que começou. Lax: a volta vem de outro site. */
const cookieDaIda = (u: URL, v: string) => `${nomeDoCookie(u)}-ida=${v}; Path=/; Max-Age=${v ? 600 : 0}; HttpOnly; SameSite=Lax${noComputador(u) ? '' : '; Secure'}`;
const lerCookie = (request: Request, nome: string) => new RegExp(`(?:^|; )${nome}=([0-9a-f]{64})`).exec(request.headers.get('Cookie') ?? '')?.[1] ?? '';
const texto = (v: unknown) => (typeof v === 'string' ? v.slice(0, 100) : '');

/** Só páginas deste endereço. No computador, o site e o app em teste usam outra porta. */
function origemPermitida(request: Request, u: URL): string | null | false {
  const origem = request.headers.get('Origin');
  if (!origem || origem === u.origin) return null;
  return noComputador(u) && URL.canParse(origem) && new URL(origem).hostname === u.hostname ? origem : false;
}
const cabecalhos = (origem: string | null | false): Record<string, string> =>
  origem ? { 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};

export const onRequestOptions = ({ request }: Contexto) => new Response(null, { status: 204, headers: cabecalhos(origemPermitida(request, new URL(request.url))) });

let tabelas: Promise<void> | null = null;
const prontas = (banco: Banco) => (tabelas ??= criarTabelas(banco).catch((e) => { tabelas = null; throw e; }));
const temSms = (env: Ambiente) => !!(env.TWILIO_SID && env.TWILIO_TOKEN && env.TWILIO_SERVICO);
const abrir = (env: Ambiente) =>
  env.BANCO && env.SEGREDO_ENTRADA && env.SEGREDO_ENTRADA.length >= 32
    ? criarEntrada({ banco: env.BANCO, segredo: env.SEGREDO_ENTRADA, agora: Date.now, sms: smsPelaTwilio({ sid: env.TWILIO_SID ?? '', token: env.TWILIO_TOKEN ?? '', servico: env.TWILIO_SERVICO ?? '' }) })
    : null;

/** Só devolve a pessoa para este site ou para o nosso app. Nunca para um endereço de fora. */
function destinoDaRede(u: URL, para: string, desafio: string): string | null {
  if (!URL.canParse(para)) return null;
  const p = new URL(para);
  if (p.protocol === 'ecojato:' || (noComputador(u) && p.protocol === 'exp:')) return /^[\w-]{43}$/.test(desafio) ? para : null;
  return p.origin === u.origin || (noComputador(u) && p.protocol === 'http:' && p.hostname === u.hostname) ? para : null;
}
const com = (destino: string, chave: string, valor: string) => `${destino}${destino.includes('?') ? '&' : '?'}${chave}=${valor}`;

/** A ida e a volta por Google, Apple e Facebook. */
export async function onRequestGet({ request, env, params }: Contexto): Promise<Response> {
  const u = new URL(request.url);
  const levar = (para: string, ...cookies: string[]) => {
    const h = new Headers({ Location: para, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    cookies.forEach((c) => h.append('Set-Cookie', c));
    return new Response(null, { status: 302, headers: h });
  };
  const recusado = `${u.origin}/entrar?rede=recusou`;
  const [passo, nome] = params.acao.split('-');
  const rede = redes.find((r): r is Rede => r === nome);
  const entrada = abrir(env), conexao = rede && conexaoCom(rede, env);
  if (!rede || !entrada || !conexao || !['ir', 'volta'].includes(passo)) return levar(recusado);
  const volta = `${u.origin}/api/entrada/volta-${rede}`;
  let destino = recusado;
  try {
    await prontas(env.BANCO!);
    if (passo === 'ir') {
      const desafio = texto(u.searchParams.get('desafio'));
      const para = destinoDaRede(u, u.searchParams.get('para') ?? '', desafio);
      if (!para) return levar(recusado);
      const ida = await entrada.comecarRede(rede, para, desafio || null);
      return levar(await conexao.ir(ida, volta), cookieDaIda(u, ida.estado));
    }
    const estado = texto(u.searchParams.get('state'));
    if (!estado || estado !== lerCookie(request, `${nomeDoCookie(u)}-ida`)) return levar(recusado, cookieDaIda(u, ''));
    const ida = await entrada.retomarIda(rede, estado);
    if (!ida) return levar(recusado, cookieDaIda(u, ''));
    destino = com(ida.destino, 'rede', 'recusou');
    const codigo = u.searchParams.get('code');
    if (!codigo) {
      // Só o nome do motivo (access_denied e afins); nada da pessoa.
      console.warn('rede', params.acao, /^[a-z_]{1,40}$/.exec(u.searchParams.get('error') ?? '')?.[0] ?? 'sem codigo');
      return levar(destino, cookieDaIda(u, ''));
    }
    const conta = await entrada.entrarPelaRede(rede, await conexao.voltar(codigo, ida, volta));
    if (ida.desafio) return levar(com(ida.destino, 'bilhete', await entrada.darBilhete(conta, ida.desafio)), cookieDaIda(u, ''));
    return levar(com(ida.destino, 'rede', 'entrou'), cookie(u, await entrada.abrirSessao(conta), 30), cookieDaIda(u, ''));
  } catch (e) {
    console.error('rede', params.acao, e instanceof Error ? e.message : 'erro');
    return levar(destino, cookieDaIda(u, ''));
  }
}

export async function onRequestPost({ request, env, params }: Contexto): Promise<Response> {
  const url = new URL(request.url);
  const origem = origemPermitida(request, url);
  const responder = (corpo: unknown, status = 200, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cabecalhos(origem), ...extra } });
  if (origem === false) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 415);
  if (params.acao === 'formas') return responder({ redes: abrir(env) ? redes.filter((r) => conexaoCom(r, env)) : [] });
  const entrada = abrir(env);
  if (!entrada || (params.acao === 'codigo' && !temSms(env))) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 503);
  const sessao = lerCookie(request, nomeDoCookie(url));
  try {
    await prontas(env.BANCO!);
    const c = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    switch (params.acao) {
      case 'codigo': return responder(await entrada.pedirCodigo(texto(c.celular), request.headers.get('CF-Connecting-IP') ?? 'sem'));
      case 'confirmar': {
        const r = await entrada.confirmar(texto(c.id), texto(c.codigo));
        return responder(r.conta, 200, { 'Set-Cookie': cookie(url, r.sessao, 30) });
      }
      case 'eu': {
        const conta = await entrada.quem(sessao);
        return conta ? responder(conta) : responder({ erro: 'REDE_RECUSOU' }, 401);
      }
      case 'bilhete': {
        const r = await entrada.trocarBilhete(texto(c.bilhete), texto(c.verificador));
        return responder(r.conta, 200, { 'Set-Cookie': cookie(url, r.sessao, 30) });
      }
      case 'conta': return responder(await entrada.criarConta(sessao, texto(c.nome)));
      case 'exclusao': await entrada.pedirExclusao(sessao); return responder({});
      case 'sair': await entrada.sair(sessao); return responder({}, 200, { 'Set-Cookie': cookie(url, '', 0) });
      default: return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 404);
    }
  } catch (e) {
    if (e instanceof Recusa) return responder({ erro: e.codigo }, e.codigo === 'MUITAS_TENTATIVAS' ? 429 : 400);
    // Sem celular nem código no registro.
    console.error('entrada', params.acao, e instanceof Error ? e.name : 'erro');
    return responder({ erro: 'ENVIO_FALHOU' }, 500);
  }
}
