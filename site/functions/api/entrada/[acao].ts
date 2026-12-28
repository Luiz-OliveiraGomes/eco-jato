import { criarEntrada, Recusa, type Banco } from '../../../servidor/entrada';

/** Tudo isto é configurado na Cloudflare. Nenhuma chave fica no site, no app ou no repositório. */
type Ambiente = { BANCO?: Banco; SEGREDO_ENTRADA?: string; TWILIO_SID?: string; TWILIO_TOKEN?: string; TWILIO_REMETENTE?: string };
type Contexto = { request: Request; env: Ambiente; params: { acao: string } };

const NOME = '__Host-eco';
const cookie = (v: string, dias: number) => `${NOME}=${v}; Path=/; Max-Age=${dias * 86_400}; HttpOnly; Secure; SameSite=Strict`;
const responder = (corpo: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });
const texto = (v: unknown) => (typeof v === 'string' ? v.slice(0, 100) : '');

function quemEnvia(env: Ambiente, noComputador: boolean) {
  const { TWILIO_SID: sid, TWILIO_TOKEN: token, TWILIO_REMETENTE: de } = env;
  if (sid && token && de) return async (celular: string, mensagem: string) => {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST', headers: { Authorization: `Basic ${btoa(`${sid}:${token}`)}` },
      body: new URLSearchParams({ To: `+55${celular}`, [de.startsWith('MG') ? 'MessagingServiceSid' : 'From']: de, Body: mensagem }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`envio ${r.status}`);
  };
  // Só no computador de quem desenvolve: na Cloudflare o endereço nunca é este.
  return noComputador ? async (_: string, mensagem: string) => console.log(mensagem) : null;
}

export async function onRequestPost({ request, env, params }: Contexto): Promise<Response> {
  const url = new URL(request.url);
  const origem = request.headers.get('Origin');
  if (origem && origem !== url.origin) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 415);
  const enviar = quemEnvia(env, url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  if (!env.BANCO || !env.SEGREDO_ENTRADA || env.SEGREDO_ENTRADA.length < 32 || !enviar) return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 503);

  const entrada = criarEntrada({ banco: env.BANCO, segredo: env.SEGREDO_ENTRADA, agora: Date.now, enviar });
  const sessao = new RegExp(`(?:^|; )${NOME}=([0-9a-f]{64})`).exec(request.headers.get('Cookie') ?? '')?.[1] ?? '';
  try {
    const c = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    switch (params.acao) {
      case 'codigo': return responder(await entrada.pedirCodigo(texto(c.celular), request.headers.get('CF-Connecting-IP') ?? 'sem'));
      case 'confirmar': {
        const r = await entrada.confirmar(texto(c.id), texto(c.codigo));
        return responder(r.conta, 200, { 'Set-Cookie': cookie(r.sessao, 30) });
      }
      case 'conta': return responder(await entrada.criarConta(sessao, texto(c.nome)));
      case 'exclusao': await entrada.pedirExclusao(sessao); return responder({});
      case 'sair': await entrada.sair(sessao); return responder({}, 200, { 'Set-Cookie': cookie('', 0) });
      default: return responder({ erro: 'ENTRADA_INDISPONIVEL' }, 404);
    }
  } catch (e) {
    if (e instanceof Recusa) return responder({ erro: e.codigo }, e.codigo === 'MUITAS_TENTATIVAS' ? 429 : 400);
    // Sem celular nem código no registro.
    console.error('entrada', params.acao, e instanceof Error ? e.name : 'erro');
    return responder({ erro: 'ENVIO_FALHOU' }, 500);
  }
}
