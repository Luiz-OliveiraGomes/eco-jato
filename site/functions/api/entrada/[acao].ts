import { abrirEntrada, cabecalhos, canalDe, comAreas, lerCookie, mandaCodigo, noComputador, nomeDoCookie, origemPermitida, prontas, responderOpcoes, type Contexto } from '../../../servidor/chamada.ts';
import { Recusa } from '../../../servidor/entrada.ts';
import { conexaoCom, redes, type Rede } from '../../../servidor/social.ts';

const cookie = (u: URL, v: string, dias: number) => `${nomeDoCookie(u)}=${v}; Path=/; Max-Age=${dias * 86_400}; HttpOnly; SameSite=Strict${noComputador(u) ? '' : '; Secure'}`;
/** Prende a ida à rede ao navegador que começou. Lax: a volta vem de outro site. */
const cookieDaIda = (u: URL, v: string) => `${nomeDoCookie(u)}-ida=${v}; Path=/; Max-Age=${v ? 600 : 0}; HttpOnly; SameSite=Lax${noComputador(u) ? '' : '; Secure'}`;
const texto = (v: unknown) => (typeof v === 'string' ? v.slice(0, 100) : '');

export const onRequestOptions = responderOpcoes;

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
  const entrada = abrirEntrada(env, u), conexao = rede && conexaoCom(rede, env);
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
  if (params.acao === 'formas') return responder({ redes: abrirEntrada(env, url) ? redes.filter((r) => conexaoCom(r, env)) : [] });
  const entrada = abrirEntrada(env, url);
  if (!entrada) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 503);
  const sessao = lerCookie(request, nomeDoCookie(url));
  try {
    await prontas(env.BANCO!);
    const c = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    switch (params.acao) {
      case 'codigo': if (!mandaCodigo(env, url, texto(c.celular))) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 503);
        return responder({ ...(await entrada.pedirCodigo(texto(c.celular), request.headers.get('CF-Connecting-IP') ?? 'sem')), canal: canalDe(env) ?? 'sms' });
      case 'confirmar': {
        const r = await entrada.confirmar(texto(c.id), texto(c.codigo), sessao);
        return responder(comAreas(r.conta, env), 200, { 'Set-Cookie': cookie(url, r.sessao, 30) });
      }
      case 'eu': {
        const conta = await entrada.quem(sessao);
        return conta ? responder(comAreas(conta, env)) : responder({ erro: 'REDE_RECUSOU' }, 401);
      }
      case 'bilhete': {
        const r = await entrada.trocarBilhete(texto(c.bilhete), texto(c.verificador));
        return responder(comAreas(r.conta, env), 200, { 'Set-Cookie': cookie(url, r.sessao, 30) });
      }
      case 'conta': return responder(comAreas(await entrada.criarConta(sessao, texto(c.nome)), env));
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
