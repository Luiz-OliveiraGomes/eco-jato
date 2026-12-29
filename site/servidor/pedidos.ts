import { bancoVazio } from '@/dados/servidor-demo';
import { dataLocal, diasDaAgenda, janelaLivre, ocupacaoDe, somarDias } from '@/dominio/agenda';
import { valorComCombo } from '@/dominio/combos';
import { configurarEmpresa, empresaDoSite } from '@/dominio/empresa';
import type { AcaoEquipe } from '@/dominio/equipe';
import { ErroApp } from '@/dominio/erro';
import { duracaoMinutos } from '@/dominio/estimativa';
import { descartarFotosVencidas } from '@/dominio/fotos';
import type { PrecoDado } from '@/dominio/precos';
import { encerrado } from '@/dominio/situacao';
import type { Horario, Movel, Peca, Pedido, Rascunho, Situacao } from '@/dominio/tipos';
import { acertar, avisarCobranca } from '@/financeiro/cobranca';
import { esconderPix, lerChavePix, type DadosDoPix } from '@/financeiro/pix';
import { pedirResgate, responderResgate } from '@/financeiro/resgate';
import { financeiroVazio, type Lancamento, type Meio, type Resgate } from '@/financeiro/tipos';
import { bairros } from '@/parceiros/dados/bairros';
import { criarMundoParceiros, type Onde } from '@/parceiros/dados/servidor-parceiros';
import { conviteAberto, regrasConvite } from '@/parceiros/dominio/convites';
import type { Candidatura } from '@/parceiros/dominio/candidatura';
import { condicoesAtuais, repasseDaVisita } from '@/parceiros/dominio/ganhos';
import { distanciaKm, regrasReserva } from '@/parceiros/dominio/regras';
import type { Atribuicao, Escolha, Mundo, Parceiro } from '@/parceiros/dominio/tipos';
import type { Aviso } from './avisos.ts';
import type { Banco, Comando } from './entrada.ts';
import { etapasDaVisita, lerOpcoes } from './ler.ts';
import type { FichaDoParceiro } from './ler.ts';
import { parceiroDaConta } from './vinculo.ts';

configurarEmpresa(empresaDoSite);
// O parceiro responde no app, que ainda não avisa sozinho; se demorar, a empresa liga e marca a resposta. Isso leva horas, e o horário fica guardado enquanto isso.
regrasConvite.minutos = 24 * 60;
regrasReserva.conviteSegura = true;
/** Parte da Eco Jato, sobre o preço cheio: o desconto do combo sai dela, não do parceiro. Falta o sócio confirmar. Vale para pedidos novos: cada pedido guarda a sua. */
const comissaoPct = 25;
/** Cidade que ainda não está no mapa: quem atende é a equipe própria. */
const foraDoMapa = (o: { cidade: string }) => !bairros.some((b) => b.cidade === o.cidade);
/** Abaixo disto, o que o cliente paga não compensa a ida de um parceiro. Sem preço na tabela não dá para saber: segue para a rede. */
const minimoDoParceiro = 12_000;
const pequeno = (pecas: Peca[]) => { const v = valorComCombo(pecas); return pecas.length > 0 && v.tipo === 'definido' && v.centavos < minimoDoParceiro; };
const daEquipe = (o: { cidade: string }, pecas: Peca[]) => foraDoMapa(o) || pequeno(pecas);

type Resposta<T> = { results: T[] };
export type BancoDePedidos = Banco & { batch(c: Comando[]): Promise<unknown[]> };
/** `gestao`: quem cuida dos pedidos da empresa. `parceiro`: traz também os pedidos em que ele aparece. Sem conta, só dá para ver os horários. */
export type Quem = { conta: string; gestao: boolean; parceiro?: string };
/** `avisar`: o que o parceiro precisa saber, só depois de gravado. */
type Dep = { banco: BancoDePedidos; agora(): number; novoId(): string; avisar?(a: Aviso): void };
/** A empresa paga por fora, pelo próprio banco: sem tarifa e sem limite. */
const regrasDoResgate = { minimo: 100, maximo: null, tarifa: 0, tarifaPorFora: false };

const TRES_HORAS = 3 * 3_600_000;
/** O servidor não fica em Natal. O instante é o mesmo; dia e hora são os de lá, que não tem horário de verão. */
class HoraDeNatal extends Date {
  #aqui() { return new Date(this.getTime() - TRES_HORAS); }
  getFullYear() { return this.#aqui().getUTCFullYear(); }
  getMonth() { return this.#aqui().getUTCMonth(); }
  getDate() { return this.#aqui().getUTCDate(); }
  getDay() { return this.#aqui().getUTCDay(); }
  getHours() { return this.#aqui().getUTCHours(); }
  getMinutes() { return this.#aqui().getUTCMinutes(); }
}

/** Outra gravação passou na frente: relê e tenta de novo. */
class Mudou extends Error {}
const limites = { tentativas: 6, abertosPorConta: 5, fotosSoltas: 30, tamanhoDaFoto: 1_900_000, diasDaGestao: 60, diasDoParceiro: 365, fotosPorVisita: 60, diasDaEquipe: 7 };
const fotoValida = (id: string, corpo: string) => !!id && corpo.length <= limites.tamanhoDaFoto && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(corpo);
const numeroDe = (p: Pedido) => Number(p.numero.replace(/\D/g, ''));
const emAberto = (r: Resgate) => r.estado === 'processando' || r.estado === 'verificar';
/** O que mudou para cada parceiro nesta gravação. */
function avisosDe(b: Mundo, pedidos: Pedido[], convites: Atribuicao[], resgates: Resgate[], antes: (pedido: string) => Atribuicao | null): Aviso[] {
  return [
    ...convites.flatMap((a): Aviso[] => {
      const era = antes(a.pedidoId), c = conviteAberto(a);
      if (c && c.id !== (era && conviteAberto(era)?.id)) return [{ parceiro: c.parceiroId, tipo: c.tipo === 'remarcacao' ? 'mudanca' : 'convite' }];
      return a.parceiroId && a.vez === 'confirmado' && era?.vez !== 'confirmado' ? [{ parceiro: a.parceiroId, tipo: 'confirmada' }] : [];
    }),
    ...pedidos.flatMap((p): Aviso[] => { const quem = p.situacao === 'cancelado' && antes(p.id)?.parceiroId; return quem ? [{ parceiro: quem, tipo: 'cancelada' }] : []; }),
    ...resgates.flatMap((r): Aviso[] => (emAberto(r) ? [] : [{ parceiro: r.parceiroId, tipo: r.estado === 'enviado' ? 'pago' : 'nao_saiu' }])),
  ];
}
type Linha = { corpo: string; recebido: string | null; atribuicao: string | null };
export type Recebido = { meio: Meio; em: string };
export type PedidoDaGestao = {
  pedido: Pedido; confirmado: boolean; recebido: Recebido | null;
  /** Pedido que passa pela rede. Nulo: vai a equipe própria. */
  rede: { vez: Atribuicao['vez']; mudanca: Horario | null; venceEm: string | null; parceiro: { id: string; nome: string; celular: string } | null; divisao: { parceiro: number; empresa: number } | null } | null;
};
export type PagamentosDaGestao = {
  /** Esperando o Pix da empresa. `trocouEm`: a chave mudou há pouco, vale confirmar com a pessoa. */
  abertos: { id: string; protocolo: string; centavos: number; criadoEm: string; nome: string; celular: string; titular: string; instituicao: string; pix: string; trocouEm: string | null }[];
  feitos: { id: string; protocolo: string; centavos: number; estado: Resgate['estado']; mudouEm: string; nome: string; destino: string; motivo: string }[];
  saldos: { id: string; nome: string; centavos: number }[];
  /** Foi e não conseguiu atender. A ida só entra no saldo com o sim da empresa. */
  idas: { id: string; numero: string; data: string; nome: string; centavos: number }[];
};
export type ParceiroDaGestao = { parceiro: Parceiro; celular: string; /** Já apareceu em algum pedido. */ usado: boolean; visitas: number };

/** As regras são as mesmas do site e do app. Aqui se decide só quem pode ver o quê e como guardar. */
export function criarPedidos({ banco, agora, novoId, avisar }: Dep) {
  const um = <T,>(sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v).first<T>();
  const comando = (sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v);
  const relogio = () => new HoraDeNatal(agora());
  const hoje = () => dataLocal(relogio());

  /** Lê só o que a operação precisa: o que ocupa a agenda, o que é da pessoa e, para a gestão, o que está em aberto. */
  async function abrir(quem: Quem) {
    const g = quem.gestao ? 1 : 0, eu = quem.parceiro ?? '', comDinheiro = !!g || !!eu;
    const [trava, linhas, moveis, ultimo, rede, livro, resgates, recebedores] = (await banco.batch([
      comando('SELECT versao FROM trava WHERE id = ?', 1),
      comando('SELECT p.corpo, p.recebido, a.corpo AS atribuicao FROM pedidos p LEFT JOIN atribuicoes a ON a.pedido = p.id WHERE p.conta = ? OR p.data >= ? OR (? = 1 AND (p.aberto = 1 OR p.data >= ?)) OR (? <> \'\' AND instr(a.corpo, ?) > 0 AND (p.aberto = 1 OR p.data >= ?)) ORDER BY p.numero',
        quem.conta, hoje(), g, somarDias(hoje(), -limites.diasDaGestao), quem.parceiro ?? '', quem.parceiro ?? '', somarDias(hoje(), -limites.diasDoParceiro)),
      comando('SELECT corpo FROM moveis WHERE conta = ?', quem.conta),
      comando('SELECT COALESCE(MAX(numero), ?) AS n FROM pedidos', 1000),
      comando('SELECT corpo FROM parceiros WHERE criado > ? ORDER BY criado, id', 0),
      comando('SELECT corpo FROM livro WHERE ? = 1 OR parceiro = ? ORDER BY rowid', g, eu),
      comando('SELECT corpo FROM resgates WHERE ? = 1 ORDER BY criado, id', comDinheiro ? 1 : 0),
      comando('SELECT parceiro, corpo FROM recebedores WHERE ? = 1 OR parceiro = ?', g, eu),
    ])) as [Resposta<{ versao: number }>, Resposta<Linha>, Resposta<{ corpo: string }>, Resposta<{ n: number }>, Resposta<{ corpo: string }>, Resposta<{ corpo: string }>, Resposta<{ corpo: string }>, Resposta<{ parceiro: string; corpo: string }>];
    const pix = new Map(recebedores.results.map((l) => [l.parceiro, JSON.parse(l.corpo) as DadosDoPix]));
    const atribuicoes = linhas.results.flatMap((l) => (l.atribuicao ? [JSON.parse(l.atribuicao) as Atribuicao] : []));

    const mundo: Mundo = {
      ...bancoVazio(), pedidos: linhas.results.map((l) => JSON.parse(l.corpo) as Pedido), moveis: moveis.results.map((l) => JSON.parse(l.corpo) as Movel),
      proximo: ultimo.results[0].n + 1,
      financeiro: {
        ...financeiroVazio(), regras: regrasDoResgate, livro: livro.results.map((l) => JSON.parse(l.corpo) as Lancamento), resgates: resgates.results.map((l) => JSON.parse(l.corpo) as Resgate),
        contas: Object.fromEntries([...pix].map(([id, d]) => [id, { titular: d.titular, instituicao: d.instituicao, chave: esconderPix(d.tipo, d.chave), verificada: true }])),
      },
      rede: { parceiros: rede.results.map((l) => JSON.parse(l.corpo) as Parceiro), atribuicoes: Object.fromEntries(atribuicoes.map((a) => [a.pedidoId, a])), ocorrencias: [], ajustes: [], comissaoPct },
    };
    acertar(mundo, relogio().toISOString());
    linhas.results.forEach((l, i) => {
      const c = mundo.financeiro.cobrancas[mundo.pedidos[i].id];
      if (c && l.recebido) { const r = JSON.parse(l.recebido) as Recebido; avisarCobranca(c, { tipo: 'recebida', meio: r.meio, tarifa: 0, previstaPara: null }, r.em); if (comDinheiro) avisarCobranca(c, { tipo: 'liberada' }, r.em); }
    });
    const livroAntes = new Set(mundo.financeiro.livro.map((l) => l.origem)), resgatesAntes = new Map(mundo.financeiro.resgates.map((r) => [r.id, JSON.stringify(r)]));
    // O que a empresa já recebeu entra no saldo de quem fez o serviço.
    if (comDinheiro) acertar(mundo, relogio().toISOString());

    let { versao } = trava.results[0];
    const antes = new Map([...mundo.pedidos, ...mundo.moveis, ...mundo.rede.parceiros].map((x) => [x.id, JSON.stringify(x)]));
    const redeAntes = new Map(atribuicoes.map((a) => [a.pedidoId, JSON.stringify(a)]));
    const guardar = async (texto: string) => {
      const novo = JSON.parse(texto) as Mundo;
      const mudou = <T extends { id: string }>(x: T) => antes.get(x.id) !== JSON.stringify(x);
      const pedidos = novo.pedidos.filter(mudou), casa = novo.moveis.filter(mudou);
      const parceiros = novo.rede.parceiros.filter(mudou), convites = Object.values(novo.rede.atribuicoes).filter((a) => redeAntes.get(a.pedidoId) !== JSON.stringify(a));
      const soltos = [...redeAntes.keys()].filter((id) => !novo.rede.atribuicoes[id]);
      const entradas = comDinheiro ? novo.financeiro.livro.filter((l) => !livroAntes.has(l.origem) && (g || l.parceiroId === eu)) : [];
      const saidas = novo.financeiro.resgates.filter((r) => resgatesAntes.get(r.id) !== JSON.stringify(r));
      if (!entradas.length && !saidas.length && !pedidos.length && !casa.length && !parceiros.length && !convites.length && !soltos.length) return;
      const gravar = [
        // Versão velha vira nulo, a coluna não aceita, e nada desta lista é gravado.
        comando('UPDATE trava SET versao = CASE WHEN versao = ? THEN versao + 1 ELSE NULL END WHERE id = 1', versao),
        ...pedidos.map((p) => comando(
          `INSERT INTO pedidos (id, numero, chave, conta, data, aberto, corpo) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET data = excluded.data, aberto = excluded.aberto, corpo = excluded.corpo`,
          p.id, numeroDe(p), p.chave, p.clienteId, p.horario.data, encerrado(p.situacao) ? 0 : 1, JSON.stringify(p))),
        ...pedidos.flatMap((p) => p.pecas.flatMap((x) => x.fotos).map((f) =>
          comando('UPDATE fotos SET pedido = ?, vence = ? WHERE id = ? AND conta = ?', p.id, p.fotosVencemEm, f.id, p.clienteId))),
        ...casa.map((m) => comando('INSERT INTO moveis (id, conta, corpo) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET corpo = excluded.corpo', m.id, m.clienteId, JSON.stringify(m))),
        ...parceiros.map((q) => comando('INSERT INTO parceiros (id, criado, corpo) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET corpo = excluded.corpo', q.id, agora(), JSON.stringify(q))),
        ...convites.map((a) => comando('INSERT INTO atribuicoes (pedido, corpo) VALUES (?, ?) ON CONFLICT (pedido) DO UPDATE SET corpo = excluded.corpo', a.pedidoId, JSON.stringify(a))),
        ...soltos.map((id) => comando('DELETE FROM atribuicoes WHERE pedido = ?', id)),
        ...entradas.map((l) => comando('INSERT INTO livro (origem, parceiro, centavos, corpo) VALUES (?, ?, ?, ?) ON CONFLICT (origem) DO NOTHING', l.origem, l.parceiroId, l.centavos, JSON.stringify(l))),
        ...saidas.map((r) => comando(
          `INSERT INTO resgates (id, chave, parceiro, criado, aberto, pix, corpo) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET aberto = excluded.aberto, corpo = excluded.corpo, pix = CASE WHEN excluded.aberto = 1 THEN pix ELSE '' END`,
          r.id, r.chave, r.parceiroId, r.criadoEm, emAberto(r) ? 1 : 0, pix.get(r.parceiroId)?.chave ?? '', JSON.stringify(r))),
      ];
      try { await banco.batch(gravar); } catch (e) { throw /trava\.versao/.test(String((e as Error)?.message)) ? new Mudou() : e; }
      versao++;
      avisosDe(novo, pedidos, convites, saidas, (id) => { const a = redeAntes.get(id); return a ? (JSON.parse(a) as Atribuicao) : null; }).filter((a) => a.parceiro !== eu).forEach((a) => avisar?.(a));
      for (const x of [...pedidos, ...casa, ...parceiros]) antes.set(x.id, JSON.stringify(x));
      for (const a of convites) redeAntes.set(a.pedidoId, JSON.stringify(a));
      for (const id of soltos) redeAntes.delete(id);
      for (const l of entradas) livroAntes.add(l.origem);
      for (const r of saidas) resgatesAntes.set(r.id, JSON.stringify(r));
    };
    return criarMundoParceiros({
      ler: async () => JSON.stringify(mundo), guardar, agora: relogio, novoId, rede: () => 'normal', espera: 0,
      cliente: () => quem.conta, valor: valorComCombo, inicial: () => mundo, daEquipe, parceiroAntesDoPreco: true,
    });
  }
  type Servidor = Awaited<ReturnType<typeof abrir>>;
  async function com<T>(quem: Quem, acao: (s: Servidor) => Promise<T>): Promise<T> {
    for (let i = 0; i < limites.tentativas; i++) {
      try { return await acao(await abrir(quem)); } catch (e) { if (!(e instanceof Mudou)) throw e; }
    }
    throw new ErroApp('SEM_CONEXAO');
  }
  const visto = (p: Pedido) => descartarFotosVencidas([p], hoje()).pedidos[0];
  const dentroDaAgenda = (h: Horario) => { if (h.data > somarDias(hoje(), diasDaAgenda - 1)) throw new ErroApp('HORARIO_OCUPADO'); };
  const daConta = (conta: string): Quem => ({ conta, gestao: false });
  const daGestao = (conta: string): Quem => ({ conta, gestao: true });

  const cliente = {
    /** Sem conta: a pessoa escolhe quem vai e quando antes de confirmar o celular. */
    dias: (o: Onde) => com(daConta(''), (s) => s.procura.diasDaEco(o)),
    temQuemAtenda: (o: Onde) => com(daConta(''), (s) => s.procura.temQuemAtenda(o)),
    profissionais: (o: Onde) => com(daConta(''), (s) => s.procura.profissionais(o)),
    diasDe: (parceiro: string, pecas: Peca[]) => com(daConta(''), (s) => s.procura.dias(parceiro, duracaoMinutos(pecas))),
    diasParaTrocar: (conta: string, id: string, parceiro: string) => com(daConta(conta), async (s) => s.procura.dias(parceiro, (await s.cliente.pedido(id)).duracaoMin, id)),
    acompanhar: (conta: string, id: string) => com(daConta(conta), (s) => s.procura.acompanhar(id)),
    trocar(conta: string, id: string, e: Escolha, h: Horario | null) {
      if (h) dentroDaAgenda(h);
      return com(daConta(conta), (s) => s.procura.trocar(id, e, h ?? undefined));
    },
    aprovar: (conta: string, id: string, sim: boolean) => com(daConta(conta), (s) => s.procura.aprovar(id, sim)),
    avaliar: (conta: string, id: string, v: { nota: number; marcas: string[]; texto: string }) => com(daConta(conta), (s) => s.procura.avaliar(id, v)),
    diasParaRemarcar: (conta: string, id: string) => com(daConta(conta), async (s) => s.cliente.dias((await s.cliente.pedido(id)).duracaoMin, id)),

    async enviar(conta: string, r: Rascunho, e: Escolha) {
      dentroDaAgenda(r.horario!);
      const abertos = await um<{ n: number }>('SELECT COUNT(*) AS n FROM pedidos WHERE conta = ? AND aberto = 1 AND chave <> ?', conta, r.chave);
      if (abertos!.n >= limites.abertosPorConta) throw new ErroApp('MUITOS_PEDIDOS');
      await comando('DELETE FROM fotos WHERE (pedido IS NULL AND criada < ?) OR vence < ?', agora() - 86_400_000, hoje()).run();
      for (const f of r.pecas.flatMap((p) => p.fotos)) {
        // A foto precisa ter chegado, ser desta conta e não estar em outro pedido.
        if (!(await um('SELECT f.id FROM fotos f LEFT JOIN pedidos p ON p.id = f.pedido WHERE f.id = ? AND f.conta = ? AND (f.pedido IS NULL OR p.chave = ?)', f.id, conta, r.chave))) throw new ErroApp('PEDIDO_INCOMPLETO');
      }
      const p = await com(daConta(conta), (s) => s.procura.enviar(r, daEquipe(r.endereco, r.pecas) ? { modo: 'eco' } : e));
      if (p.clienteId !== conta) throw new ErroApp('NAO_ENCONTRADO');
      return visto(p);
    },
    pedidos: (conta: string) => com(daConta(conta), async (s) => (await s.cliente.pedidos()).map(visto)),
    pedido: (conta: string, id: string) => com(daConta(conta), async (s) => ({ pedido: visto(await s.cliente.pedido(id)), pagamento: await s.cliente.pagamento(id) })),
    cancelar: (conta: string, id: string) => com(daConta(conta), (s) => s.cliente.cancelar(id)),
    remarcar(conta: string, id: string, h: Horario) {
      dentroDaAgenda(h);
      return com(daConta(conta), (s) => s.cliente.remarcar(id, h));
    },
    aceitar: (conta: string, id: string) => com(daConta(conta), (s) => s.cliente.aceitarOrcamento(id)),
    responderDivergencia: (conta: string, id: string, aceita: boolean) => com(daConta(conta), (s) => s.cliente.responderDivergencia(id, aceita)),
    ajuda: (conta: string, id: string, assunto: string, texto: string) =>
      com(daConta(conta), async (s) => {
        const p = await s.cliente.pedido(id);
        if (p.ajudas.filter((a) => !a.respondida).length >= 5) throw new ErroApp('MUITAS_TENTATIVAS');
        return s.cliente.pedirAjuda({ pedidoId: id, etapa: p.situacao, assunto, texto });
      }),
    moveis: (conta: string) => com(daConta(conta), (s) => s.cliente.moveis()),
    renomearMovel: (conta: string, id: string, apelido: string) => com(daConta(conta), (s) => s.cliente.renomearMovel(id, apelido)),

    /** `corpo`: JPEG em base64, já reduzido e sem os dados da câmera. Só é lido de volta como texto. */
    async guardarFoto(conta: string, id: string, corpo: string) {
      if (!fotoValida(id, corpo)) throw new ErroApp('PEDIDO_INCOMPLETO');
      const gravou = await um(
        `INSERT INTO fotos (id, conta, criada, corpo) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM fotos WHERE conta = ? AND pedido IS NULL AND criada > ?) < ?
         ON CONFLICT (id) DO NOTHING RETURNING id`, id, conta, agora(), corpo, conta, agora() - 86_400_000, limites.fotosSoltas);
      if (!gravou && !(await um('SELECT id FROM fotos WHERE id = ? AND conta = ?', id, conta))) throw new ErroApp('MUITAS_TENTATIVAS');
    },
    async foto(quem: Quem, id: string) {
      const f = await um<{ corpo: string }>('SELECT corpo FROM fotos WHERE id = ? AND (conta = ? OR ? = 1) AND (vence IS NULL OR vence >= ?)', id, quem.conta, quem.gestao ? 1 : 0, hoje());
      if (!f) throw new ErroApp('NAO_ENCONTRADO');
      return f.corpo;
    },
  };

  /** O parceiro de um pedido: quem aceitou ou quem ainda vai responder. */
  const redeDe = (s: Servidor, id: string) => s.interno.operar((b) => {
    const a = b.rede.atribuicoes[id], convite = a ? conviteAberto(a) : null;
    const semPreco = b.pedidos.find((p) => p.id === id)?.valor.tipo !== 'definido';
    return a ? { vez: a.vez, convite, quem: a.parceiroId ?? convite?.parceiroId ?? null, semPreco } : null;
  });
  async function celularesDosParceiros() {
    const { results } = (await banco.batch([comando('SELECT id, celular FROM parceiros WHERE criado > ?', 0)]))[0] as Resposta<{ id: string; celular: string }>;
    return new Map(results.map((x) => [x.id, x.celular]));
  }
  /** Quanto fica com cada um, pelo preço de agora. Só a empresa vê. */
  const divisaoDe = (p: Pedido, condicoes: Atribuicao['condicoes']) => {
    const c = p.valor.tipo === 'definido' ? condicoesAtuais(p, { condicoes }) : null;
    return c && p.valor.tipo === 'definido' ? { parceiro: c.repasse, empresa: p.valor.centavos - c.repasse } : null;
  };
  const confirmarEquipe = (s: Servidor, id: string) => s.interno.operar((b) => {
    const p = b.pedidos.find((x) => x.id === id);
    if (!p) throw new ErroApp('NAO_ENCONTRADO');
    if (!['enviado', 'em_analise'].includes(p.situacao)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
    if (p.valor.tipo !== 'definido' || p.valor.origem !== 'tabela') throw new ErroApp('VALOR_PENDENTE');
    p.situacao = 'confirmado';
    p.historico.push({ situacao: 'confirmado', em: relogio().toISOString(), por: 'gestao' });
    return p;
  });
  /** O sim do parceiro, dado no app ou por telefone à empresa. */
  const aceitarConvite = async (s: Servidor, quem: string, id: string, convite: string) => {
    await s.parceiro.aceitar(quem, id, convite);
    // Nome que o próprio cliente escolheu não precisa de outro sim.
    const agora = await redeDe(s, id), p = await s.interno.operar((b) => b.pedidos.find((x) => x.id === id)!);
    if (agora?.vez === 'gestao_confirmar' && !agora.semPreco && p.situacao === 'enviado') await s.gestaoParceiros.confirmar(id);
    // Sem preço ainda: o cliente aprova o nome e o valor de uma vez, quando o valor chegar.
    if (agora?.vez === 'cliente_aprovar' && agora.semPreco) await s.interno.operar((b) => void (b.rede.atribuicoes[id].vez = 'gestao_confirmar'));
  };
  const gestao = {
    lista: (conta: string) =>
      com(daGestao(conta), async (s): Promise<PedidoDaGestao[]> => {
        const pedidos = await s.gestao.pedidos(), { rede } = await s.gestaoParceiros.painel();
        const { results } = (await banco.batch([comando('SELECT p.id, p.recebido, c.celular FROM pedidos p LEFT JOIN contas c ON c.id = p.conta WHERE p.aberto = 1 OR p.data >= ? OR p.conta = ?', somarDias(hoje(), -limites.diasDaGestao), conta)]))[0] as Resposta<{ id: string; recebido: string | null; celular: string | null }>;
        const celulares = await celularesDosParceiros();
        const redeDoPedido = (p: Pedido): PedidoDaGestao['rede'] => {
          const a = rede.atribuicoes[p.id];
          if (!a) return null;
          const c = conviteAberto(a), q = rede.parceiros.find((x) => x.id === (a.parceiroId ?? c?.parceiroId));
          return { vez: a.vez, mudanca: c?.tipo === 'remarcacao' ? c.horario : null, venceEm: c?.venceEm ?? null, parceiro: q ? { id: q.id, nome: q.nome, celular: celulares.get(q.id) ?? '' } : null, divisao: q ? divisaoDe(p, a.condicoes ?? c?.condicoes ?? null) : null };
        };
        const mais = new Map(results.map((x) => [x.id, x]));
        return pedidos.map((p) => { const x = mais.get(p.id); return { pedido: visto(p), confirmado: x?.celular === p.contato.celular, recebido: x?.recebido ? (JSON.parse(x.recebido) as Recebido) : null, rede: redeDoPedido(p) }; });
      }),
    /** Preço todo da tabela: a pessoa já viu e aceitou ao enviar. Falta só a empresa garantir a visita. */
    confirmar: (conta: string, id: string) =>
      com(daGestao(conta), async (s) => {
        const r = await redeDe(s, id);
        if (r?.semPreco) throw new ErroApp('VALOR_PENDENTE');
        return r ? s.gestaoParceiros.confirmar(id) : confirmarEquipe(s, id);
      }),
    /** Preço que a gestão definiu: o cliente ainda precisa aceitar. */
    mandarValor: (conta: string, id: string, precos: Record<string, PrecoDado>, combo: string[]) =>
      com(daGestao(conta), async (s) => {
        const p = (await s.gestao.pedidos()).find((x) => x.id === id);
        if (!p) throw new ErroApp('NAO_ENCONTRADO');
        const r = await redeDe(s, id);
        if (r && (r.vez !== 'gestao_confirmar' || r.convite)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        if (p.situacao !== 'em_analise') await s.gestao.analisar(id);
        return s.gestao.enviarOrcamento(id, precos, combo);
      }),
    cancelar: (conta: string, id: string) => com(daGestao(conta), (s) => s.gestao.cancelar(id)),
    responderAjuda: (conta: string, id: string, ajuda: string) => com(daGestao(conta), (s) => s.gestao.responderAjuda(id, ajuda)),
    avancar: (conta: string, id: string, para: Situacao) =>
      com(daGestao(conta), async (s) => {
        if (!etapasDaVisita.includes(para)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const base = () => ({ id: novoId(), pedidoId: id, em: relogio().toISOString() });
        const p = (await s.gestao.pedidos()).find((x) => x.id === id);
        if (!p) throw new ErroApp('NAO_ENCONTRADO');
        const quem = (await redeDe(s, id))?.quem;
        const registrar = (a: Parameters<typeof s.equipe.registrar>[0]) => (quem ? s.parceiro.registrar(quem, a) : s.equipe.registrar(a));
        if (para === 'concluido') for (const x of p.pecas) await registrar({ ...base(), tipo: 'peca', pecaId: x.id, feita: true });
        await registrar({ ...base(), tipo: 'situacao', para });
      }),
    /** A empresa falou com o parceiro e marca aqui o que ele respondeu. */
    responderPeloParceiro: (conta: string, id: string, sim: boolean) =>
      com(daGestao(conta), async (s) => {
        const r = await redeDe(s, id);
        if (!r?.convite) throw new ErroApp('CONVITE_ENCERRADO');
        return sim ? aceitarConvite(s, r.convite.parceiroId, id, r.convite.id) : s.parceiro.recusar(r.convite.parceiroId, id, r.convite.id, 'Respondeu à empresa');
      }),
    /** Aceitou e depois não pode mais: o pedido procura outra pessoa. */
    parceiroDesistiu: (conta: string, id: string) =>
      com(daGestao(conta), async (s) => {
        const quem = (await redeDe(s, id))?.quem;
        if (!quem) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        await s.parceiro.desistir(quem, id, 'Avisou a empresa');
      }),
    candidatos: (conta: string, id: string) =>
      com(daGestao(conta), async (s) => {
        const p = (await s.gestao.pedidos()).find((x) => x.id === id);
        if (!p) throw new ErroApp('NAO_ENCONTRADO');
        const casa = bairros.find((b) => b.nome === p.endereco.bairro && b.cidade === p.endereco.cidade);
        return (await s.gestaoParceiros.candidatos(id)).map((q) => ({ id: q.id, nome: q.nome, km: casa ? distanciaKm(q, casa) : null }));
      }),
    chamarParceiro: (conta: string, id: string, parceiro: string) => com(daGestao(conta), (s) => s.gestaoParceiros.distribuir(id, parceiro)),
    /** Ninguém da rede pode: a visita passa para a agenda da equipe própria. */
    nossaEquipe: (conta: string, id: string) =>
      com(daGestao(conta), (s) => s.interno.operar((b) => {
        const p = b.pedidos.find((x) => x.id === id), a = b.rede.atribuicoes[id];
        if (!p || !a) throw new ErroApp('NAO_ENCONTRADO');
        if (!['gestao_distribuir', 'cliente_escolher'].includes(a.vez) || encerrado(p.situacao)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const nossas = b.pedidos.filter((x) => !b.rede.atribuicoes[x.id] && !['cancelado', 'nao_realizado'].includes(x.situacao)).map((x) => ocupacaoDe(x.horario, x.duracaoMin));
        if (!janelaLivre(p.horario, nossas, p.duracaoMin, relogio())) throw new ErroApp('HORARIO_OCUPADO');
        delete b.rede.atribuicoes[id];
      })),

    parceiros: (conta: string) =>
      com(daGestao(conta), async (s): Promise<ParceiroDaGestao[]> => {
        const { rede, pedidos } = await s.gestaoParceiros.painel(), celulares = await celularesDosParceiros();
        const { results } = (await banco.batch([comando('SELECT q.id FROM parceiros q WHERE q.criado > ? AND EXISTS (SELECT 1 FROM atribuicoes a WHERE instr(a.corpo, q.id) > 0)', 0)]))[0] as Resposta<{ id: string }>;
        const usados = new Set(results.map((x) => x.id));
        return rede.parceiros.map((parceiro) => ({
          parceiro, celular: celulares.get(parceiro.id) ?? '', usado: usados.has(parceiro.id),
          visitas: pedidos.filter((p) => rede.atribuicoes[p.id].parceiroId === parceiro.id && !encerrado(p.situacao)).length,
        }));
      }),
    /** `retrato`: JPEG novo em base64; vazio mantém o que há; nulo tira. */
    async salvarParceiro(conta: string, id: string, { ficha, celular }: { ficha: FichaDoParceiro; celular: string }, retrato: string | null) {
      if (retrato && (retrato.length > 200_000 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(retrato))) throw new ErroApp('CADASTRO_INCOMPLETO');
      const foto = retrato ? novoId() : null, quem = id || novoId();
      let antiga: string | undefined;
      if (foto) await comando('INSERT INTO retratos (id, corpo) VALUES (?, ?)', foto, retrato).run();
      await com(daGestao(conta), (s) => s.interno.operar((b) => {
        let q = b.rede.parceiros.find((x) => x.id === quem);
        if (!q && id) throw new ErroApp('NAO_ENCONTRADO');
        if (!q) {
          q = {
            id: quem, cor: b.rede.parceiros.length % 6, equipamentos: [], pausado: false, situacao: 'aprovado', motivo: null, servicos: 0, resumo: { soma: 0, total: 0 },
            avaliacoes: [], portfolio: [], indicadores: { convites: 0, aceitos: 0, visitas: 0, pontuais: 0, retornos: 0 }, ...ficha,
          };
          b.rede.parceiros.push(q);
        }
        antiga = q.foto;
        Object.assign(q, ficha);
        if (foto) q.foto = foto;
        else if (retrato === null) delete q.foto;
      }));
      await comando('UPDATE parceiros SET celular = ? WHERE id = ?', celular, quem).run();
      if (antiga && retrato !== '') await comando('DELETE FROM retratos WHERE id = ?', antiga).run();
      return { id: quem };
    },
    /** Pausado não recebe pedido novo. As visitas já aceitas continuam com ele. */
    pausarParceiro: (conta: string, id: string, pausado: boolean) => com(daGestao(conta), async (s) => { await s.parceiro.pausar(id, pausado); }),
    /** Só sai de vez quem nunca apareceu em um pedido. Os outros são pausados. */
    async apagarParceiro(id: string) {
      const era = await um<{ corpo: string }>('SELECT corpo FROM parceiros WHERE id = ?', id);
      await banco.batch([
        comando('UPDATE trava SET versao = versao + 1 WHERE id = ?', 1),
        comando('DELETE FROM recebedores WHERE parceiro = ? AND NOT EXISTS (SELECT 1 FROM atribuicoes WHERE instr(corpo, ?) > 0)', id, id),
        comando('DELETE FROM parceiros WHERE id = ? AND NOT EXISTS (SELECT 1 FROM atribuicoes WHERE instr(corpo, ?) > 0)', id, id),
      ]);
      if (await um('SELECT id FROM parceiros WHERE id = ?', id)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      const foto = era && (JSON.parse(era.corpo) as Parceiro).foto;
      if (foto) await comando('DELETE FROM retratos WHERE id = ?', foto).run();
    },
    /** Peça diferente do pedido, com a equipe esperando no local. `centavos` nulo mantém o combinado. */
    decidirDivergencia: (conta: string, id: string, centavos: number | null) =>
      com(daGestao(conta), (s) => s.gestao.decidirDivergencia(id, centavos === null ? { decisao: 'manter' } : { decisao: 'alterar', centavos })),
    async receber(id: string, meio: Meio | null) {
      const r = meio && JSON.stringify({ meio, em: relogio().toISOString() } satisfies Recebido);
      const p = await um<{ corpo: string }>('SELECT corpo FROM pedidos WHERE id = ?', id);
      if (!p) throw new ErroApp('NAO_ENCONTRADO');
      if ((JSON.parse(p.corpo) as Pedido).situacao !== 'concluido') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      if (r) {
        await comando('UPDATE pedidos SET recebido = ? WHERE id = ?', r, id).run();
        // Põe a parte do parceiro no saldo dele já.
        await com(daGestao(''), (s) => s.interno.operar(() => undefined));
        return;
      }
      // Desfazer tira a parte do parceiro do saldo. Se ele já resgatou, não dá mais.
      const origem = `repasse:${id}`;
      await banco.batch([
        comando('UPDATE trava SET versao = versao + 1 WHERE id = ?', 1),
        comando(`UPDATE pedidos SET recebido = NULL WHERE id = ? AND NOT EXISTS (
          SELECT 1 FROM livro l WHERE l.origem = ? AND (SELECT SUM(x.centavos) FROM livro x WHERE x.parceiro = l.parceiro) < l.centavos)`, id, origem),
        comando('DELETE FROM livro WHERE origem = ? AND EXISTS (SELECT 1 FROM pedidos WHERE id = ? AND recebido IS NULL)', origem, id),
      ]);
      if (await um('SELECT id FROM pedidos WHERE id = ? AND recebido IS NOT NULL', id)) throw new ErroApp('JA_REPASSADO');
    },
    pagamentos: (conta: string) =>
      com(daGestao(conta), async (s): Promise<PagamentosDaGestao> => {
        const celulares = await celularesDosParceiros();
        const { results } = (await banco.batch([comando('SELECT r.id, r.pix, q.mudou FROM resgates r LEFT JOIN recebedores q ON q.parceiro = r.parceiro WHERE r.aberto = ?', 1)]))[0] as Resposta<{ id: string; pix: string; mudou: number | null }>;
        const chaves = new Map(results.map((x) => [x.id, x]));
        return s.interno.operar((b) => {
          const nome = (id: string) => b.rede.parceiros.find((q) => q.id === id)?.nome ?? 'Parceiro que saiu', f = b.financeiro;
          return {
            abertos: f.resgates.filter(emAberto).map((r) => {
              const x = chaves.get(r.id), nova = x?.mudou && agora() - x.mudou < 7 * 86_400_000;
              return { id: r.id, protocolo: r.protocolo, centavos: r.recebe, criadoEm: r.criadoEm, nome: nome(r.parceiroId), celular: celulares.get(r.parceiroId) ?? '', titular: r.destino.titular, instituicao: r.destino.instituicao, pix: x?.pix ?? '', trocouEm: nova ? new Date(x.mudou!).toISOString() : null };
            }),
            feitos: f.resgates.filter((r) => !emAberto(r)).sort((x, y) => y.mudouEm.localeCompare(x.mudouEm)).slice(0, 30)
              .map((r) => ({ id: r.id, protocolo: r.protocolo, centavos: r.recebe, estado: r.estado, mudouEm: r.mudouEm, nome: nome(r.parceiroId), destino: `${r.destino.instituicao}, ${r.destino.chave}`, motivo: r.motivo ?? '' })),
            saldos: b.rede.parceiros.map((q) => ({ id: q.id, nome: q.nome, centavos: f.livro.filter((l) => l.parceiroId === q.id).reduce((t, l) => t + l.centavos, 0) })).filter((x) => x.centavos > 0),
            idas: b.pedidos.flatMap((p) => {
              const quem = p.situacao === 'nao_realizado' && b.rede.atribuicoes[p.id]?.parceiroId;
              return quem && !f.livro.some((l) => l.origem === `repasse:${p.id}`) ? [{ id: p.id, numero: p.numero, data: p.horario.data, nome: nome(quem), centavos: repasseDaVisita }] : [];
            }),
          };
        });
      }),
    /** A empresa fez o Pix pelo banco dela e marca aqui. O sistema não movimenta dinheiro. */
    responderResgate: (conta: string, id: string, pago: boolean, motivo: string) =>
      com(daGestao(conta), (s) => s.interno.operar((b) => {
        const para = pago ? 'enviado' : 'falhou', era = b.financeiro.resgates.find((r) => r.id === id);
        if (era && !emAberto(era) && era.estado !== para) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const r = responderResgate(b.financeiro, id, para, relogio().toISOString());
        if (!pago && motivo && !r.motivo) r.motivo = motivo;
      })),
    liberarIda: (conta: string, id: string) => com(daGestao(conta), (s) => s.gestaoParceiros.liberarIda(id)),
  };
  /** Os retratos são públicos: aparecem para quem está escolhendo. */
  const retrato = async (id: string) => (await um<{ corpo: string }>('SELECT corpo FROM retratos WHERE id = ?', id))?.corpo ?? null;
  /** Uma equipe só: todos veem as visitas do dia. Pedido sem confirmação, cancelado ou com parceiro não é dela. Vai sem celular, preço nem ajuda. */
  const daVisita = async (s: Servidor, id: string) => {
    const data = (await s.gestao.pedidos()).find((x) => x.id === id)?.horario.data;
    const p = data && (await s.equipe.agenda(data)).find((x) => x.id === id);
    if (!p) throw new ErroApp('NAO_ENCONTRADO');
    return p;
  };
  const visita = (id: string) => com(daGestao(''), (s) => daVisita(s, id));
  /** Só entra no registro peça deste pedido, com opções que existem, e foto que já chegou. */
  async function conferirAcao(p: Pick<Pedido, 'id' | 'pecas'>, a: AcaoEquipe): Promise<AcaoEquipe> {
    const peca = 'pecaId' in a ? p.pecas.find((x) => x.id === a.pecaId) : null;
    if (peca === undefined) throw new ErroApp('NAO_ENCONTRADO');
    if (a.tipo === 'foto' && !(await um('SELECT id FROM fotos WHERE id = ? AND pedido = ?', a.foto.id, p.id))) throw new ErroApp('PEDIDO_INCOMPLETO');
    return a.tipo === 'divergencia' && peca ? { ...a, opcoes: lerOpcoes(peca.tipo, a.opcoes) } : a;
  }
  /** Fica na conta do cliente, que é quem vai ver, e vence junto com as outras do pedido. */
  async function guardarFotoDaVisita(p: Pick<Pedido, 'id' | 'clienteId' | 'fotosVencemEm'>, id: string, corpo: string) {
    const gravou = await um(
      `INSERT INTO fotos (id, conta, pedido, criada, vence, corpo) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM fotos WHERE pedido = ?) < ?
       ON CONFLICT (id) DO NOTHING RETURNING id`, id, p.clienteId, p.id, agora(), p.fotosVencemEm, corpo, p.id, limites.fotosPorVisita);
    if (!gravou && !(await um('SELECT id FROM fotos WHERE id = ? AND pedido = ?', id, p.id))) throw new ErroApp('MUITAS_TENTATIVAS');
  }
  const fotoDePedido = async (id: string) => {
    const f = await um<{ corpo: string; pedido: string }>('SELECT corpo, pedido FROM fotos WHERE id = ? AND pedido IS NOT NULL AND (vence IS NULL OR vence >= ?)', id, hoje());
    if (!f) throw new ErroApp('NAO_ENCONTRADO');
    return f;
  };
  const equipe = {
    async agenda(data: string) {
      if (!/^20\d\d-\d\d-\d\d$/.test(data) || data < somarDias(hoje(), -1) || data > somarDias(hoje(), limites.diasDaEquipe)) throw new ErroApp('NAO_ENCONTRADO');
      return com(daGestao(''), async (s) => (await s.equipe.agenda(data)).map(visto));
    },
    registrar: (a: AcaoEquipe) =>
      com(daGestao(''), async (s) => {
        return visto(await s.equipe.registrar(await conferirAcao(await daVisita(s, a.pedidoId), a)));
      }),
    async guardarFoto(pedido: string, id: string, corpo: string) {
      if (!fotoValida(id, corpo)) throw new ErroApp('PEDIDO_INCOMPLETO');
      await guardarFotoDaVisita(await visita(pedido), id, corpo);
    },
    async foto(id: string) {
      const f = await fotoDePedido(id);
      await visita(f.pedido);
      return f.corpo;
    },
  };

  /** Quem conta é a conta que mandou o cadastro aprovado. Tudo aqui vale só para os pedidos em que ele aparece. */
  const doParceiro = (quem: string): Quem => ({ conta: '', gestao: false, parceiro: quem });
  /** O pedido como o parceiro vê, sem o que é do cliente ou de outro parceiro. */
  const semCliente = (p: Pedido): Pedido => ({ ...visto(p), clienteId: '', chave: '' });
  /** O pedido inteiro, só depois de confirmado com ele. */
  const minhaVisita = (s: Servidor, quem: string, id: string) => s.interno.operar((b) => {
    const p = b.pedidos.find((x) => x.id === id), a = b.rede.atribuicoes[id];
    if (!p || a?.parceiroId !== quem || a.vez !== 'confirmado') throw new ErroApp('NAO_ENCONTRADO');
    return p;
  });
  const parceiro = {
    /** Nulo: a conta não é de um parceiro, ou a empresa tirou a pessoa da rede. */
    daConta: (conta: string) => parceiroDaConta(banco, conta),
    /** Quem a empresa cadastrou à mão não mandou cadastro: para o aplicativo, vale a ficha que ela preencheu. */
    async cadastroDe(conta: string): Promise<Candidatura | null> {
      const id = await parceiroDaConta(banco, conta), l = id && (await um<{ corpo: string; celular: string; criado: number }>('SELECT corpo, celular, criado FROM parceiros WHERE id = ?', id));
      if (!l) return null;
      const q = JSON.parse(l.corpo) as Parceiro, { nome, sobre, bairro, alcanceKm, especialidades, equipamentos, disponibilidade: { dias, inicio, fim } } = q;
      const cidade = bairros.find((b) => b.nome === bairro && b.x === q.x && b.y === q.y)?.cidade ?? 'Natal';
      return {
        id: q.id, situacao: 'aprovado', motivo: null, versao: 0, enviadaEm: new Date(l.criado).toISOString(), provas: [], decisao: null,
        dados: { nome, sobre, bairro, cidade, alcanceKm, especialidades, equipamentos, dias, inicio, fim, celular: l.celular, nomeCompleto: nome, cpf: '', experiencia: '', referencias: '' },
      };
    },
    inicio: (quem: string) =>
      com(doParceiro(quem), async (s) => {
        const { convites, servicos, ...resto } = await s.parceiro.inicio(quem);
        return {
          ...resto, convites: convites.map((c) => ({ ...c, pedido: semCliente(c.pedido) })),
          servicos: servicos.map((x) => ({ ...x, pedido: semCliente(x.pedido), atribuicao: { ...x.atribuicao, linha: [] } })),
        };
      }),
    aceitar: (quem: string, id: string, convite: string) => com(doParceiro(quem), (s) => aceitarConvite(s, quem, id, convite)),
    recusar: (quem: string, id: string, convite: string, motivo: string) => com(doParceiro(quem), (s) => s.parceiro.recusar(quem, id, convite, motivo)),
    desistir: (quem: string, id: string, motivo: string) => com(doParceiro(quem), (s) => s.parceiro.desistir(quem, id, motivo)),
    pausar: (quem: string, pausado: boolean) => com(doParceiro(quem), async (s) => { await s.parceiro.pausar(quem, pausado); }),
    /** Fecha ou abre um dia inteiro para pedidos novos. Visita marcada continua valendo. */
    fecharDia(quem: string, data: string, fechado: boolean) {
      if (!/^20\d\d-\d\d-\d\d$/.test(data) || data < hoje() || data > somarDias(hoje(), limites.diasDoParceiro)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      return com(doParceiro(quem), (s) => s.interno.operar((b) => {
        const d = b.rede.parceiros.find((q) => q.id === quem)!.disponibilidade;
        d.bloqueios = [...d.bloqueios.filter((x) => x.data !== data && x.data >= hoje()), ...(fechado ? [{ data, inicio: 0, fim: 1440 }] : [])].sort((x, y) => x.data.localeCompare(y.data));
      }));
    },
    registrar: (quem: string, a: AcaoEquipe) =>
      com(doParceiro(quem), async (s) => {
        // Repetido depois de encerrar: a visita já saiu da vez dele, mas a resposta é a mesma.
        const p = (await s.parceiro.servico(quem, a.pedidoId)).pedido;
        return semCliente(await s.parceiro.registrar(quem, await conferirAcao(p, a)));
      }),
    /** A chave inteira só volta a aparecer para a empresa, na hora de pagar. */
    async guardarPix(quem: string, d: DadosDoPix) {
      const chave = lerChavePix(d.tipo, d.chave);
      if (!chave || d.titular.length < 3 || d.instituicao.length < 2) throw new ErroApp('PIX_INVALIDO');
      await comando('INSERT INTO recebedores (parceiro, mudou, corpo) VALUES (?, ?, ?) ON CONFLICT (parceiro) DO UPDATE SET mudou = excluded.mudou, corpo = excluded.corpo', quem, agora(), JSON.stringify({ ...d, chave })).run();
    },
    /** Pede o Pix. Repetir a mesma `chave` devolve o mesmo pedido. */
    resgatar: (quem: string, chave: string, centavos: number) =>
      com(doParceiro(quem), (s) => s.interno.operar((b) => pedirResgate(b.financeiro, { parceiroId: quem, chave, centavos, id: novoId(), agora: relogio().toISOString() }))),
    resgate: (quem: string, id: string) => com(doParceiro(quem), (s) => s.parceiro.resgate(quem, id)),
    async guardarFoto(quem: string, pedido: string, id: string, corpo: string) {
      if (!fotoValida(id, corpo)) throw new ErroApp('PEDIDO_INCOMPLETO');
      await guardarFotoDaVisita(await com(doParceiro(quem), (s) => minhaVisita(s, quem, pedido)), id, corpo);
    },
    /** As fotos ajudam a decidir: abrem desde o convite, e fecham para quem recusou. */
    async foto(quem: string, id: string) {
      const f = await fotoDePedido(id);
      const pode = await com(doParceiro(quem), (s) => s.interno.operar((b) => {
        const a = b.rede.atribuicoes[f.pedido];
        return !!a && (a.parceiroId ?? conviteAberto(a)?.parceiroId) === quem && b.pedidos.find((p) => p.id === f.pedido)?.situacao !== 'cancelado';
      }));
      if (!pode) throw new ErroApp('NAO_ENCONTRADO');
      return f.corpo;
    },
  };
  return { cliente, gestao, equipe, parceiro, retrato };
}
