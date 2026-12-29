import type { AcaoEquipe } from '@/dominio/equipe';
import { ErroApp, type CodigoErro } from '@/dominio/erro';
import type { PrecoDado } from '@/dominio/precos';
import type { Pedido } from '@/dominio/tipos';
import type { Candidatura, DadosDaCandidatura, TipoDeProva } from '@/parceiros/dominio/candidatura';
import type { DadosDoPix } from '@/financeiro/pix';
import type { Resgate } from '@/financeiro/tipos';
import type { MundoParceiros } from '@/parceiros/dados/servidor-parceiros';
import type { ServidorEquipe, ServidorGestao } from './servidor-demo';

/** `rede`: o pedido está com um parceiro, e não com a equipe própria. */
export type PedidoDaEmpresa = { pedido: Pedido; rede: { vez: string; parceiro: { nome: string } | null } | null };
export type GestaoDaEmpresa = Pick<ServidorGestao, 'pedidos'> & {
  lista(): Promise<PedidoDaEmpresa[]>;
  /** Preço todo da tabela, que o cliente já aceitou ao enviar. */
  confirmar(id: string): Promise<unknown>;
  /** Preço que a gestão definiu: o cliente ainda precisa aceitar. */
  enviarOrcamento(id: string, precos: Record<string, PrecoDado>, combo: string[]): Promise<unknown>;
  cancelar(id: string): Promise<unknown>;
  decidirDivergencia(id: string, d: Parameters<ServidorGestao['decidirDivergencia']>[1]): Promise<unknown>;
  responderAjuda(pedidoId: string, ajudaId: string): Promise<unknown>;
};
type AreaDaFoto = 'pedidos' | 'equipe' | 'parceiro';
type Dep = {
  /** Nulo: versão montada sem o endereço do servidor. */
  base: string | null;
  buscar?: typeof fetch;
  /** Conteúdo do arquivo em base64. Falha quando ele não existe mais. */
  lerArquivo(uri: string): Promise<string>;
  apagar(uris: string[]): void;
  /** O acesso venceu: a pessoa precisa entrar de novo. */
  semSessao(): void;
  /** Por onde a pessoa pode ver a foto de um pedido, na ordem em que vale tentar. */
  areas(): AreaDaFoto[];
};
const espera = { comum: 20_000, foto: 60_000 };

/** Os pedidos de verdade, no mesmo servidor do site. Quem pode o quê é decidido lá, a cada chamada. */
export function criarServidorDaEmpresa({ base, buscar = fetch, lerArquivo, apagar, semSessao, areas }: Dep) {
  async function chamar<T>(area: 'gestao' | 'equipe' | 'pedidos' | 'parceiro', acao: string, corpo: object = {}, limite = espera.comum): Promise<T> {
    if (base === null) throw new ErroApp('SEM_SERVIDOR');
    const corte = new AbortController();
    const relogio = setTimeout(() => corte.abort(), limite);
    try {
      let r: Response;
      try {
        r = await buscar(`${base}/api/${area}/${acao}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: corte.signal });
      } catch { throw new ErroApp('SEM_CONEXAO'); }
      // Sem o servidor ligado, quem responde é uma página comum. Cortada no meio, a resposta não vale.
      const v = await r.json().catch(() => ({ erro: corte.signal.aborted ? 'SEM_CONEXAO' : 'SEM_SERVIDOR' }));
      if (r.ok && !v?.erro) return v as T;
      if (v?.erro === 'SEM_SESSAO') semSessao();
      const e = new ErroApp(v?.erro as CodigoErro);
      throw e.message ? e : new ErroApp('SEM_CONEXAO');
    } finally { clearTimeout(relogio); }
  }
  const lista = () => chamar<PedidoDaEmpresa[]>('gestao', 'lista');
  const gestao: GestaoDaEmpresa = {
    lista,
    pedidos: async () => (await lista()).map((x) => x.pedido),
    confirmar: (id) => chamar('gestao', 'confirmar', { id }),
    enviarOrcamento: (id, precos, combo) => chamar('gestao', 'valor', { id, precos, combo }),
    cancelar: (id) => chamar('gestao', 'cancelar', { id }),
    decidirDivergencia: (id, d) => chamar('gestao', 'divergencia', { id, ...d }),
    responderAjuda: (id, ajuda) => chamar('gestao', 'responder', { id, ajuda }),
  };
  /** A foto vai antes do registro que fala dela. O id é o mesmo a cada tentativa, então repetir não duplica. */
  const registrarEm = (area: 'equipe' | 'parceiro') => async (a: AcaoEquipe) => {
    if (a.tipo !== 'foto') return chamar<Pedido>(area, 'registrar', { acao: a });
    const corpo = await lerArquivo(a.foto.uri).catch(() => { throw new ErroApp('PEDIDO_INCOMPLETO'); });
    await chamar(area, 'foto', { pedido: a.pedidoId, id: a.foto.id, corpo }, espera.foto);
    const p = await chamar<Pedido>(area, 'registrar', { acao: a });
    apagar([a.foto.uri]);
    return p;
  };
  const equipe: ServidorEquipe = { agenda: (data) => chamar('equipe', 'agenda', { data }), registrar: registrarEm('equipe') };
  const foto = async (id: string) => {
    let falha: unknown = new ErroApp('NAO_ENCONTRADO');
    for (const area of areas()) {
      try { return `data:image/jpeg;base64,${(await chamar<{ corpo: string }>(area, 'ver-foto', { id }, espera.foto)).corpo}`; } catch (e) { falha = e; }
    }
    throw falha;
  };
  /** Pedidos e agenda de quem teve o cadastro aprovado. O servidor sabe quem é pela conta. */
  const rede = {
    inicio: () => chamar<Awaited<ReturnType<MundoParceiros['parceiro']['inicio']>>>('parceiro', 'inicio'),
    aceitar: (id: string, convite: string) => chamar<unknown>('parceiro', 'aceitar', { id, convite }),
    recusar: (id: string, convite: string, motivo: string) => chamar<unknown>('parceiro', 'recusar', { id, convite, motivo }),
    desistir: (id: string, motivo: string) => chamar<unknown>('parceiro', 'desistir', { id, motivo }),
    pausar: (pausado: boolean) => chamar<unknown>('parceiro', 'pausar', { pausado }),
    fecharDia: (data: string, fechado: boolean) => chamar<unknown>('parceiro', 'fechar-dia', { data, fechado }),
    registrar: registrarEm('parceiro'),
    guardarPix: (d: DadosDoPix) => chamar<unknown>('parceiro', 'pix', d),
    /** Repetir a mesma `chave` devolve o mesmo resgate. */
    resgatar: (chave: string, centavos: number) => chamar<Resgate>('parceiro', 'resgatar', { chave, centavos }),
    resgate: (id: string) => chamar<Resgate>('parceiro', 'resgate', { id }),
    aparelho: (endereco: string) => chamar<unknown>('parceiro', 'aparelho', { endereco }),
    tirarAparelho: (endereco: string) => chamar<unknown>('parceiro', 'tirar-aparelho', { endereco }),
  };
  /** O cadastro de quem quer ser parceiro. Quem decide são os donos, no painel do site. */
  const candidatura = {
    /** Nulo: esta conta ainda não mandou. */
    minha: async () => (await chamar<{ cadastro: Candidatura | null }>('parceiro', 'cadastro')).cadastro,
    /** Repetir o mesmo id não guarda outra. */
    prova: (id: string, tipo: TipoDeProva, corpo: string) => chamar<unknown>('parceiro', 'prova', { id, tipo, corpo }, espera.foto),
    enviar: async (dados: DadosDaCandidatura, provas: string[]) => (await chamar<{ cadastro: Candidatura }>('parceiro', 'enviar', { dados, provas, aceite: true })).cadastro,
  };
  return { gestao, equipe, rede, foto, candidatura };
}
