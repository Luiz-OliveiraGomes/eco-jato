export type Rede = 'google' | 'apple' | 'facebook';
export const redes: Rede[] = ['google', 'apple', 'facebook'];
/** Configurado na Cloudflare ou em `site/.dev.vars`. */
export type ChavesSociais = {
  GOOGLE_ID?: string; GOOGLE_SEGREDO?: string; FACEBOOK_ID?: string; FACEBOOK_SEGREDO?: string;
  APPLE_ID?: string; APPLE_EQUIPE?: string; APPLE_CHAVE_ID?: string; APPLE_CHAVE?: string;
};
export type Ida = { estado: string; nonce: string; verificador: string };
export type Pessoa = { sub: string; nome: string | null };
type Conexao = { ir(ida: Ida, volta: string): Promise<string>; voltar(codigo: string, ida: Ida, volta: string): Promise<Pessoa> };

const b64 = (b: ArrayBuffer | Uint8Array | string) =>
  btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const desafioDe = async (verificador: string) => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador)));
const lerCarga = (jwt: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)))) as Record<string, unknown>;

/** O documento vem direto da rede, por conexão protegida e com o nosso segredo. Aqui se confere para quem, por quem e de qual ida ele é. */
function conferir(jwt: unknown, para: string, de: string[], nonce: string, agora: number): Pessoa {
  const c = lerCarga(String(jwt));
  if (c.aud !== para || !de.includes(String(c.iss)) || c.nonce !== nonce || Number(c.exp) * 1000 < agora || !c.sub) throw new Error('documento recusado');
  return { sub: String(c.sub), nome: typeof c.name === 'string' ? c.name : null };
}
/** A Apple troca o segredo fixo por um documento curto, assinado com a chave da empresa. */
async function segredoDaApple(k: ChavesSociais, agora: number) {
  const der = Uint8Array.from(atob(k.APPLE_CHAVE!.replace(/-----[^-]+-----|\\n|\s/g, '')), (x) => x.charCodeAt(0));
  const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const t = Math.floor(agora / 1000);
  const corpo = `${b64(JSON.stringify({ alg: 'ES256', kid: k.APPLE_CHAVE_ID }))}.${b64(JSON.stringify({ iss: k.APPLE_EQUIPE, iat: t, exp: t + 300, aud: 'https://appleid.apple.com', sub: k.APPLE_ID }))}`;
  return `${corpo}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, new TextEncoder().encode(corpo)))}`;
}

/** Só pede o nome. Sem e-mail, sem contatos, sem publicar nada. Nulo quando a rede ainda não foi configurada. */
export function conexaoCom(rede: Rede, k: ChavesSociais, buscar: typeof fetch = fetch, agora: () => number = Date.now): Conexao | null {
  const trocar = async (url: string, corpo: Record<string, string>) => {
    const r = await buscar(url, { method: 'POST', body: new URLSearchParams(corpo), signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error(`troca ${r.status}`);
    return (await r.json()) as Record<string, unknown>;
  };
  const endereco = (base: string, q: Record<string, string>) => `${base}?${new URLSearchParams(q)}`;
  if (rede === 'google' && k.GOOGLE_ID && k.GOOGLE_SEGREDO) {
    const { GOOGLE_ID: id, GOOGLE_SEGREDO: segredo } = k;
    return {
      ir: async (i, volta) => endereco('https://accounts.google.com/o/oauth2/v2/auth', { client_id: id, redirect_uri: volta, response_type: 'code', scope: 'openid profile', state: i.estado, nonce: i.nonce, code_challenge: await desafioDe(i.verificador), code_challenge_method: 'S256', prompt: 'select_account' }),
      voltar: async (code, i, volta) => conferir((await trocar('https://oauth2.googleapis.com/token', { client_id: id, client_secret: segredo, code, code_verifier: i.verificador, grant_type: 'authorization_code', redirect_uri: volta })).id_token, id, ['https://accounts.google.com', 'accounts.google.com'], i.nonce, agora()),
    };
  }
  if (rede === 'apple' && k.APPLE_ID && k.APPLE_EQUIPE && k.APPLE_CHAVE_ID && k.APPLE_CHAVE) {
    const id = k.APPLE_ID;
    return {
      ir: async (i, volta) => endereco('https://appleid.apple.com/auth/authorize', { client_id: id, redirect_uri: volta, response_type: 'code', response_mode: 'query', state: i.estado, nonce: i.nonce }),
      voltar: async (code, i, volta) => conferir((await trocar('https://appleid.apple.com/auth/token', { client_id: id, client_secret: await segredoDaApple(k, agora()), code, grant_type: 'authorization_code', redirect_uri: volta })).id_token, id, ['https://appleid.apple.com'], i.nonce, agora()),
    };
  }
  if (rede === 'facebook' && k.FACEBOOK_ID && k.FACEBOOK_SEGREDO) {
    const { FACEBOOK_ID: id, FACEBOOK_SEGREDO: segredo } = k;
    return {
      ir: async (i, volta) => endereco('https://www.facebook.com/v23.0/dialog/oauth', { client_id: id, redirect_uri: volta, response_type: 'code', scope: 'public_profile', state: i.estado }),
      voltar: async (code, _, volta) => {
        const { access_token: passe } = await trocar('https://graph.facebook.com/v23.0/oauth/access_token', { client_id: id, client_secret: segredo, code, redirect_uri: volta });
        const r = await buscar('https://graph.facebook.com/v23.0/me?fields=id,name', { headers: { Authorization: `Bearer ${passe}` }, signal: AbortSignal.timeout(12_000) });
        const p = (await r.json()) as { id?: string; name?: string };
        if (!r.ok || !p.id) throw new Error('perfil recusado');
        return { sub: p.id, nome: p.name ?? null };
      },
    };
  }
  return null;
}
