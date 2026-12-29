import { ErroApp, type CodigoErro } from '@/dominio/erro';
import { criarAvisos, type Aviso } from './avisos.ts';
import { criarCandidaturas } from './candidaturas.ts';
import { criarExclusoes } from './exclusoes.ts';
import { abrirEntrada, cabecalhos, comAreas, lerCookie, nomeDoCookie, origemPermitida, prontas, type Contexto } from './chamada.ts';
import { objeto } from './ler.ts';
import { criarPedidos, type BancoDePedidos } from './pedidos.ts';

type Pessoa = { id: string; nome: string; celular: string; gestao: boolean; equipe: boolean };
type Chamada = { pedidos: ReturnType<typeof criarPedidos>; candidaturas: ReturnType<typeof criarCandidaturas>; exclusoes: ReturnType<typeof criarExclusoes>; avisos: ReturnType<typeof criarAvisos>; corpo: Record<string, unknown>; /** Recusa quem não entrou. */ eu(): Pessoa; pessoa: Pessoa | null };
export type Acoes = Record<string, (c: Chamada) => Promise<unknown>>;
const situacaoDe: Partial<Record<CodigoErro, number>> = { SEM_SESSAO: 401, CELULAR_NAO_CONFIRMADO: 403, NAO_ENCONTRADO: 404, HORARIO_OCUPADO: 409, PEDIDO_JA_ENVIADO: 409, MUITAS_TENTATIVAS: 429, MUITOS_PEDIDOS: 429, SEM_CONEXAO: 503, SEM_SERVIDOR: 503 };

const tamanhos: Record<string, number> = { foto: 2_000_000, prova: 2_000_000, 'parceiro-salvar': 260_000 };

/** A entrada de todas as chamadas de pedido: de onde veio, quem é e o que pode. */
export const atender = (acoes: Acoes) => async ({ request, env, params, waitUntil }: Contexto): Promise<Response> => {
  const u = new URL(request.url), origem = origemPermitida(request, u);
  const responder = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo ?? {}), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cabecalhos(origem) } });
  const recusar = (codigo: CodigoErro, status = situacaoDe[codigo] ?? 400) => responder({ erro: codigo }, status);
  if (origem === false) return recusar('NAO_ENCONTRADO', 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return recusar('PEDIDO_INCOMPLETO', 415);
  const entrada = abrirEntrada(env, u);
  if (!entrada) return recusar('SEM_SERVIDOR');
  if (!Object.hasOwn(acoes, params.acao)) return recusar('NAO_ENCONTRADO');
  try {
    const texto = Number(request.headers.get('Content-Length') ?? 0) > 2_000_000 ? '' : await request.text();
    if (!texto || texto.length > (tamanhos[params.acao] ?? 60_000)) return recusar('PEDIDO_INCOMPLETO', 413);
    await prontas(env.BANCO!);
    const sessao = lerCookie(request, nomeDoCookie(u));
    const conta = sessao ? await entrada.quem(sessao) : null;
    // Sem nome, a conta ainda não terminou de ser criada.
    const pessoa = conta?.nome ? { id: conta.id, nome: conta.nome, celular: conta.celular, gestao: comAreas(conta, env).vinculos.gestao, equipe: comAreas(conta, env).vinculos.equipe } : null;
    let corpo: unknown;
    try { corpo = JSON.parse(texto); } catch { return recusar('PEDIDO_INCOMPLETO'); }
    const dep = { banco: env.BANCO as BancoDePedidos, agora: Date.now, novoId: () => crypto.randomUUID() };
    const porAvisar: Aviso[] = [], avisos = criarAvisos(dep), pedidos = criarPedidos({ ...dep, avisar: (a) => porAvisar.push(a) });
    try { return responder(await acoes[params.acao]({
      pedidos, candidaturas: criarCandidaturas({ ...dep, pedidos }), exclusoes: criarExclusoes(dep), avisos, corpo: objeto(corpo), pessoa,
      eu: () => { if (!pessoa) throw new ErroApp('SEM_SESSAO'); return pessoa; },
    })); } finally {
      // O aviso nunca atrasa nem derruba a resposta.
      if (porAvisar.length) { const saindo = avisos.mandar(porAvisar).catch(() => undefined); if (waitUntil) waitUntil(saindo); else await saindo; }
    }
  } catch (e) {
    if (e instanceof ErroApp) return recusar(e.codigo);
    // Nada da pessoa nem do pedido no registro.
    console.error('pedidos', params.acao, e instanceof Error ? e.name : 'erro');
    return recusar('SEM_CONEXAO', 500);
  }
};
