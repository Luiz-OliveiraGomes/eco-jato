import { dataLocal, diasDaAgenda, diasDisponiveis, janelaLivre, ocupacaoDe, somarDias, type Dia } from '@/dominio/agenda';
import { decidirDivergencia, responderDivergencia } from '@/dominio/divergencia';
import { aplicarAcao, type AcaoEquipe } from '@/dominio/equipe';
import { ErroApp } from '@/dominio/erro';
import { duracaoMinutos } from '@/dominio/estimativa';
import { aplicarCombo, fecharOrcamento, valorDe, type PrecoDado } from '@/dominio/precos';
import { descartarFotosVencidas, diasDeFoto } from '@/dominio/fotos';
import { duplicadaDe, proximaEtapa } from '@/dominio/rascunho';
import { encerrado, mudarSituacao, podeRemarcar } from '@/dominio/situacao';
import { catalogo } from '@/dominio/catalogo';
import type { Horario, Movel, Ocupacao, Papel, Pedido, Rascunho, Situacao, Valor } from '@/dominio/tipos';

export type EstadoRede = 'normal' | 'sem_rede' | 'resposta_perdida';

export type ServidorCliente = {
  /** `remarcando`: pedido cuja visita atual não conta como ocupada. */
  dias(duracaoMin: number, remarcando?: string): Promise<Dia[]>;
  horarioLivre(h: Horario, duracaoMin: number): Promise<boolean>;
  enviar(r: Rascunho): Promise<Pedido>;
  pedidos(): Promise<Pedido[]>;
  pedido(id: string): Promise<Pedido>;
  cancelar(id: string): Promise<Pedido>;
  remarcar(id: string, h: Horario): Promise<Pedido>;
  aceitarOrcamento(id: string): Promise<Pedido>;
  responderDivergencia(id: string, aceita: boolean): Promise<Pedido>;
  pedirAjuda(a: { pedidoId: string; etapa: Situacao; assunto: string; texto: string }): Promise<Pedido>;
  moveis(): Promise<Movel[]>;
  renomearMovel(id: string, apelido: string): Promise<void>;
};
export type ServidorGestao = {
  pedidos(): Promise<Pedido[]>;
  analisar(id: string): Promise<Pedido>;
  /** `precos`: o que a gestão definiu, por peça. `combo`: peças que recebem o desconto. */
  enviarOrcamento(id: string, precos: Record<string, PrecoDado>, combo: string[]): Promise<Pedido>;
  /** Desconto em um pedido que já tem valor, antes da visita. */
  aplicarCombo(id: string, combo: string[]): Promise<Pedido>;
  cancelar(id: string): Promise<Pedido>;
  decidirDivergencia(id: string, d: Parameters<typeof decidirDivergencia>[1]): Promise<Pedido>;
  responderAjuda(pedidoId: string, ajudaId: string): Promise<Pedido>;
};
export type ServidorEquipe = {
  agenda(data: string): Promise<Pedido[]>;
  registrar(a: AcaoEquipe): Promise<Pedido>;
};
export type ControleDemo = {
  ocupar(h: Horario): Promise<void>;
  recomecar(): Promise<void>;
  limparFotos(): Promise<string[]>;
};

export type Banco = {
  pedidos: Pedido[]; bloqueios: Ocupacao[]; moveis: Movel[]; proximo: number;
  /** O que já veio de um banco anterior, por origem e id. */
  importados?: string[];
};
export const bancoVazio = (): Banco => ({ pedidos: [], bloqueios: [], moveis: [], proximo: 1001 });

type Dependencias = {
  ler(): Promise<string | null>;
  guardar(v: string): Promise<void>;
  agora(): Date;
  novoId(): string;
  rede(): EstadoRede;
  espera: number;
  inicial(): Banco;
  /** Quem está usando o aparelho como cliente. */
  cliente?: () => string;
  /** Roda uma vez, ao abrir o banco, antes de qualquer operação. */
  preparar?: (b: Banco) => Promise<Banco>;
  /** Roda depois de cada operação, antes de guardar. */
  depois?: (b: Banco) => void;
  /** Pedidos que ocupam a equipe própria. Sem isto, todos ocupam. */
  daEquipe?: (b: Banco, p: Pedido) => boolean;
};

/** Pedidos feitos sem conta ficam neste aparelho, com este dono. */
export const VISITANTE = 'cliente-demo';

/**
 * SIMULAÇÃO LOCAL. Imita as respostas de um servidor para testar o app.
 * As separações de acesso daqui não protegem nada: qualquer regra de segurança
 * precisa existir no servidor de verdade.
 */
export function criarServidorDemo(dep: Dependencias) {
  let banco: Banco | null = null;
  let fila: Promise<unknown> = Promise.resolve();
  const daEquipe = dep.daEquipe ?? (() => true);
  const eu = () => dep.cliente?.() ?? VISITANTE;

  const abrir = async (): Promise<Banco> => {
    const lido: Banco = JSON.parse((await dep.ler()) ?? 'null') ?? dep.inicial();
    return dep.preparar ? dep.preparar(lido) : lido;
  };
  let abrindo: Promise<void> | null = null;
  /** Abre uma vez só, mesmo com duas chamadas juntas. Se falhar, a próxima tenta de novo. */
  const carregar = async (): Promise<Banco> => {
    if (!banco) await (abrindo ??= abrir().then((b) => void (banco ??= b)).finally(() => { abrindo = null; }));
    return banco!;
  };

  /** Uma operação por vez, para duas pessoas nunca levarem o mesmo horário. */
  function operar<T>(acao: (b: Banco) => T): Promise<T> {
    const executar = async () => {
      if (dep.espera) await new Promise((r) => setTimeout(r, dep.espera));
      if (dep.rede() === 'sem_rede') throw new ErroApp('SEM_CONEXAO');
      const b = await carregar();
      const resultado = acao(b);
      dep.depois?.(b);
      await dep.guardar(JSON.stringify(b));
      if (dep.rede() === 'resposta_perdida') throw new ErroApp('SEM_RESPOSTA');
      return structuredClone(resultado);
    };
    const vez = fila.then(executar, executar);
    fila = vez.catch(() => undefined);
    return vez;
  }

  const em = () => dep.agora().toISOString();
  const ocupadas = (b: Banco, menos?: string) => [
    ...b.bloqueios,
    ...b.pedidos
      .filter((p) => p.id !== menos && daEquipe(b, p) && p.situacao !== 'cancelado' && p.situacao !== 'nao_realizado')
      .map((p) => ocupacaoDe(p.horario, p.duracaoMin)),
  ];
  const achar = (b: Banco, id: string, doCliente = false) => {
    const p = b.pedidos.find((x) => x.id === id && (!doCliente || x.clienteId === eu()));
    if (!p) throw new ErroApp('NAO_ENCONTRADO');
    return p;
  };
  const trocar = (b: Banco, novo: Pedido) => {
    b.pedidos = b.pedidos.map((p) => (p.id === novo.id ? novo : p));
    return novo;
  };
  const mudar = (id: string, para: Situacao, papel: Papel, antes: (p: Pedido) => Pedido = (p) => p) =>
    operar((b) => trocar(b, mudarSituacao(antes(achar(b, id, papel === 'cliente')), para, papel, em())));

  const montar = (b: Banco, r: Rascunho & { horario: Horario }, valor: Valor): Pedido => ({
    id: dep.novoId(),
    numero: `ECO-${b.proximo++}`,
    chave: r.chave,
    clienteId: eu(),
    pecas: r.pecas,
    endereco: r.endereco,
    contato: r.contato,
    horario: r.horario,
    duracaoMin: duracaoMinutos(r.pecas),
    valor,
    situacao: 'enviado',
    historico: [{ situacao: 'enviado', em: em(), por: 'cliente' }],
    divergencia: null,
    ajudas: [],
    execucao: { pecasFeitas: [], fotos: [], observacao: '' },
    acoesAplicadas: [],
    fotosVencemEm: somarDias(r.horario.data, diasDeFoto),
  });
  /** Reenvio do mesmo rascunho devolve o pedido que já existe. */
  const jaEnviado = (b: Banco, r: Rascunho) => {
    const existente = b.pedidos.find((p) => p.chave === r.chave);
    if (existente && !duplicadaDe(existente, r)) throw new ErroApp('PEDIDO_JA_ENVIADO');
    return existente;
  };

  const cliente: ServidorCliente = {
    dias: (duracao, remarcando) => operar((b) => diasDisponiveis(ocupadas(b, remarcando), duracao, dep.agora(), diasDaAgenda)),
    horarioLivre: (h, duracao) => operar((b) => janelaLivre(h, ocupadas(b), duracao, dep.agora())),
    enviar: (r) =>
      operar((b) => {
        const existente = jaEnviado(b, r);
        if (existente) return existente;
        if (proximaEtapa(r) !== 'revisao' || !r.horario) throw new ErroApp('PEDIDO_INCOMPLETO');
        if (!janelaLivre(r.horario, ocupadas(b), duracaoMinutos(r.pecas), dep.agora())) throw new ErroApp('HORARIO_OCUPADO');
        const novo = montar(b, { ...r, horario: r.horario }, valorDe(r.pecas));
        b.pedidos.push(novo);
        return novo;
      }),
    pedidos: () => operar((b) => b.pedidos.filter((p) => p.clienteId === eu()).reverse()),
    pedido: (id) => operar((b) => achar(b, id, true)),
    cancelar: (id) => mudar(id, 'cancelado', 'cliente'),
    remarcar: (id, h) =>
      operar((b) => {
        const p = achar(b, id, true);
        if (!podeRemarcar(p.situacao)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        if (!janelaLivre(h, ocupadas(b, id), p.duracaoMin, dep.agora())) throw new ErroApp('HORARIO_OCUPADO');
        return trocar(b, { ...p, horario: h, fotosVencemEm: somarDias(h.data, diasDeFoto) });
      }),
    aceitarOrcamento: (id) => mudar(id, 'confirmado', 'cliente'),
    responderDivergencia: (id, aceita) => operar((b) => trocar(b, responderDivergencia(achar(b, id, true), aceita))),
    pedirAjuda: ({ pedidoId, ...a }) =>
      operar((b) => {
        const p = achar(b, pedidoId, true);
        return trocar(b, { ...p, ajudas: [...p.ajudas, { ...a, id: dep.novoId(), em: em(), respondida: false }] });
      }),
    moveis: () => operar((b) => b.moveis.filter((m) => m.clienteId === eu())),
    renomearMovel: (id, apelido) =>
      operar((b) => {
        b.moveis = b.moveis.map((m) => (m.id === id && m.clienteId === eu() ? { ...m, apelido } : m));
      }),
  };

  const gestao: ServidorGestao = {
    pedidos: () => operar((b) => [...b.pedidos].reverse()),
    analisar: (id) => mudar(id, 'em_analise', 'gestao'),
    enviarOrcamento: (id, precos, combo) => mudar(id, 'orcamento_enviado', 'gestao', (p) => ({ ...p, valor: fecharOrcamento(p.pecas, precos, combo) })),
    aplicarCombo: (id, combo) =>
      operar((b) => {
        const p = achar(b, id);
        if (!podeRemarcar(p.situacao) || p.valor.tipo !== 'definido') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        return trocar(b, { ...p, valor: aplicarCombo(p.valor, p.pecas, combo) });
      }),
    cancelar: (id) => mudar(id, 'cancelado', 'gestao'),
    decidirDivergencia: (id, d) => operar((b) => trocar(b, decidirDivergencia(achar(b, id), d))),
    responderAjuda: (pedidoId, ajudaId) =>
      operar((b) => {
        const p = achar(b, pedidoId);
        return trocar(b, { ...p, ajudas: p.ajudas.map((a) => (a.id === ajudaId ? { ...a, respondida: true } : a)) });
      }),
  };

  /** A equipe recebe só o que precisa para trabalhar. */
  const paraEquipe = (p: Pedido): Pedido => ({
    ...p, valor: { tipo: 'sob_consulta' }, contato: { ...p.contato, celular: '' }, ajudas: [],
  });
  /** Peça limpa pela primeira vez entra em Minha Casa. */
  const guardarMoveis = (b: Banco, p: Pedido): Pedido => ({
    ...p,
    pecas: p.pecas.map((x) => {
      if (x.movelId) return x;
      const movel: Movel = {
        id: dep.novoId(), clienteId: p.clienteId, apelido: catalogo[x.tipo].nome, tipo: x.tipo, opcoes: x.opcoes,
      };
      b.moveis.push(movel);
      return { ...x, movelId: movel.id };
    }),
  });
  const equipe: ServidorEquipe = {
    agenda: (data) =>
      operar((b) =>
        b.pedidos
          .filter((p) => daEquipe(b, p) && p.horario.data === data && p.historico.some((h) => h.situacao === 'confirmado') && p.situacao !== 'cancelado')
          .sort((x, y) => x.horario.inicio - y.horario.inicio)
          .map(paraEquipe),
      ),
    registrar: (a) =>
      operar((b) => {
        const antes = achar(b, a.pedidoId);
        let depois = aplicarAcao(antes, a);
        if (depois.situacao === 'concluido' && !encerrado(antes.situacao)) depois = guardarMoveis(b, depois);
        return paraEquipe(trocar(b, depois));
      }),
  };

  const demo: ControleDemo = {
    ocupar: (h) => operar((b) => void b.bloqueios.push(ocupacaoDe(h, 60))),
    recomecar: async () => {
      // O que já foi trazido do banco antigo não volta.
      banco = { ...dep.inicial(), importados: (await carregar()).importados };
      await dep.guardar(JSON.stringify(banco));
    },
    limparFotos: () =>
      operar((b) => {
        const r = descartarFotosVencidas(b.pedidos, dataLocal(dep.agora()));
        b.pedidos = r.pedidos;
        return r.apagar;
      }),
  };

  /** Peças para outro mundo de demonstração montar as próprias operações. */
  const interno = { operar, achar, trocar, ocupadas, montar, jaEnviado, guardarMoveis, em, eu, carregar };
  return { cliente, gestao, equipe, demo, interno };
}
export type Servidor = ReturnType<typeof criarServidorDemo>;
