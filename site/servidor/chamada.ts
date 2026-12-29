import { criarEntrada, type Banco, type EnvioDeCodigo } from './entrada.ts';
import { criarTabelas } from './esquema.ts';
import { codigoPeloWhatsapp, smsPelaTwilio, smsPeloTextbee } from './sms.ts';
import type { ChavesSociais } from './social.ts';

/** Configurado na Cloudflare ou, no computador, em `site/.dev.vars`. Nenhuma chave vai para o site, o app ou o repositório. */
export type Ambiente = ChavesSociais & {
  BANCO?: Banco; SEGREDO_ENTRADA?: string; TWILIO_SID?: string; TWILIO_TOKEN?: string; TWILIO_SERVICO?: string;
  /** WhatsApp oficial da Meta. Com o passe e o número (a identificação que a Meta dá, não o telefone), o código sai por ele e não por SMS. */
  WHATSAPP_PASSE?: string; WHATSAPP_NUMERO?: string; WHATSAPP_MODELO?: string;
  /** Com esta chave, o código sai pelo textbee e não pela Twilio. `TEXTBEE_APARELHO` só é preciso com mais de um celular. */
  TEXTBEE_CHAVE?: string; TEXTBEE_APARELHO?: string;
  /** Celulares de quem cuida dos pedidos, separados por vírgula. */
  GESTAO?: string;
  /** Celulares de quem faz as visitas, separados por vírgula. */
  EQUIPE?: string;
  /** Só vale no computador: os números fictícios (84 90000-00xx) entram com o código 123456, sem SMS. */
  CONTAS_DE_TESTE?: string;
};
export type Contexto = { request: Request; env: Ambiente; params: { acao: string }; waitUntil?(p: Promise<unknown>): void };

/** Endereço de rede de casa. Publicado, o endereço nunca é um destes. */
export const noComputador = (u: URL) => u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|10\.|192\.168\.)/.test(u.hostname);
export const nomeDoCookie = (u: URL) => (noComputador(u) ? 'eco' : '__Host-eco');
export const lerCookie = (request: Request, nome: string) => new RegExp(`(?:^|; )${nome}=([0-9a-f]{64})`).exec(request.headers.get('Cookie') ?? '')?.[1] ?? '';

/** Só páginas deste endereço. No computador, o site e o app em teste usam outra porta. */
export function origemPermitida(request: Request, u: URL): string | null | false {
  const origem = request.headers.get('Origin');
  if (!origem || origem === u.origin) return null;
  return noComputador(u) && URL.canParse(origem) && new URL(origem).hostname === u.hostname ? origem : false;
}
export const cabecalhos = (origem: string | null | false): Record<string, string> =>
  origem ? { 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
export const responderOpcoes = ({ request }: Pick<Contexto, 'request'>) => new Response(null, { status: 204, headers: cabecalhos(origemPermitida(request, new URL(request.url))) });

type ComVinculos = { celular: string; vinculos: { gestao: boolean; equipe: boolean; parceiroId: string | null } };
const naLista = (lista: string | undefined, celular: string) => !!celular && (lista ?? '').split(',').some((x) => x.replace(/\D/g, '') === celular);
/** A área de cada um: pelo cadastro da conta ou pelo celular, já confirmado por código. */
export const comAreas = <T extends ComVinculos>(conta: T, env: Ambiente): T => ({
  ...conta, vinculos: { ...conta.vinculos, gestao: conta.vinculos.gestao || naLista(env.GESTAO, conta.celular), equipe: conta.vinculos.equipe || naLista(env.EQUIPE, conta.celular) },
});

let tabelas: Promise<void> | null = null;
export const prontas = (banco: Banco) => (tabelas ??= criarTabelas(banco).catch((e) => { tabelas = null; throw e; }));

const ficticio = (celular: string) => /^849000000\d\d$/.test(celular);
export const testando = (env: Ambiente, u: URL) => noComputador(u) && env.CONTAS_DE_TESTE === '1';
/** Por onde o código sai. Nulo: ninguém foi configurado. */
export const canalDe = (env: Ambiente): 'whatsapp' | 'sms' | null =>
  env.WHATSAPP_PASSE && env.WHATSAPP_NUMERO ? 'whatsapp' : env.TEXTBEE_CHAVE || (env.TWILIO_SID && env.TWILIO_TOKEN && env.TWILIO_SERVICO) ? 'sms' : null;
export const mandaCodigo = (env: Ambiente, u: URL, celular: string) => (testando(env, u) && ficticio(celular)) || !!canalDe(env);

export function abrirEntrada(env: Ambiente, u: URL) {
  if (!env.BANCO || !env.SEGREDO_ENTRADA || env.SEGREDO_ENTRADA.length < 32) return null;
  const real = canalDe(env) === 'whatsapp'
    ? codigoPeloWhatsapp({ passe: env.WHATSAPP_PASSE!, numero: env.WHATSAPP_NUMERO!, modelo: env.WHATSAPP_MODELO || 'codigo_de_entrada', segredo: env.SEGREDO_ENTRADA })
    : env.TEXTBEE_CHAVE
    ? smsPeloTextbee({ chave: env.TEXTBEE_CHAVE, aparelho: env.TEXTBEE_APARELHO, segredo: env.SEGREDO_ENTRADA })
    : smsPelaTwilio({ sid: env.TWILIO_SID ?? '', token: env.TWILIO_TOKEN ?? '', servico: env.TWILIO_SERVICO ?? '' });
  const sms: EnvioDeCodigo = !testando(env, u) ? real : {
    enviar: async (c, id) => { if (!ficticio(c)) await real.enviar(c, id); },
    conferir: async (c, codigo, id) => (ficticio(c) ? (codigo === '123456' ? 'certo' : 'errado') : real.conferir(c, codigo, id)),
  };
  return criarEntrada({ banco: env.BANCO, segredo: env.SEGREDO_ENTRADA, agora: Date.now, sms, reservado: (c) => naLista(env.GESTAO, c) || naLista(env.EQUIPE, c) });
}
