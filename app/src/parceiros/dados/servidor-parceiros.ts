import type { Candidatura } from '@/parceiros/dominio/candidatura';
import { criarServidorDemo, VISITANTE, type EstadoRede, type ServidorCliente } from '@/dados/servidor-demo';
import { dataLocal, diasDaAgenda, diasDisponiveis, janelaLivre, somarDias, type Dia } from '@/dominio/agenda';
import { aplicarAcao, type AcaoEquipe } from '@/dominio/equipe';
import { ErroApp } from '@/dominio/erro';
import { orcar, valorDe } from '@/dominio/precos';
import { duracaoMinutos } from '@/dominio/estimativa';
import { diasDeFoto } from '@/dominio/fotos';
import { proximaEtapa } from '@/dominio/rascunho';
import { encerrado, mudarSituacao, podeRemarcar } from '@/dominio/situacao';
import type { Horario, Peca, Pedido, Rascunho, Valor } from '@/dominio/tipos';
import { acertar, avisarCobranca, comFinanceiro, liberarIda, pagamentoDoCliente, type AvisoDoProvedor } from '@/financeiro/cobranca';
import { pedirResgate, responderResgate } from '@/financeiro/resgate';
import { carteiraDe, contaEcoJato } from '@/financeiro/saldos';
import { financeiroVazio, type EstadoResgate, type Financeiro } from '@/financeiro/tipos';
import type { Profissional } from '../dominio/busca';
import {
  aceitarConvite, acharParceiro, anotar, atribuicaoDe, buscarOutro, candidatos, conviteAberto, convidar, encerrarAtribuicao, estaLivre,
  fecharConvite, localDo, soltar, vencerConvites, type Contexto,
} from '../dominio/convites';
import { condicoesAtuais, ganhosDe } from '../dominio/ganhos';
import { acharBairro, bairroPadrao, cobre, diasDoParceiro, distanciaKm, fazTudo, proximaDoCadastro, recebeConvites, reservasDe } from '../dominio/regras';
import type { Atribuicao, Convite, DecisaoOcorrencia, Escolha, Mundo, Parceiro, SituacaoCadastro, Vez } from '../dominio/tipos';

type Dependencias = {
  ler(): Promise<string | null>; guardar(v: string): Promise<void>; agora(): Date; novoId(): string; rede(): EstadoRede; espera: number;
  inicial(): Mundo; cliente?: () => string; preparar?: (b: Mundo) => Promise<Mundo>;
  /** Financeiro de um banco que ainda não tinha um. */
  financeiro?: () => Financeiro;
  /** Como o pedido novo recebe preço. Sem isto, a tabela pura. */
  valor?: (pecas: Peca[]) => Valor;
  /** O cliente escolhe a pessoa mesmo sem preço fechado: ela responde, a gestão manda o valor e o aceite do cliente confirma tudo. */
  parceiroAntesDoPreco?: boolean;
  /** Pedido que não vai para a rede: quem atende é a equipe própria. */
  daEquipe?: (o: { bairro: string; cidade: string }, pecas: Peca[]) => boolean;
};
export type Onde = { bairro: string; cidade: string; pecas: Peca[] };
/** O que o cliente acompanha: nada sobre a conta do parceiro. */
export type Acompanhamento = {
  modo: Atribuicao['modo']; vez: Vez; linha: Atribuicao['linha']; avaliacao: Atribuicao['avaliacao'];
  convite: Pick<Convite, 'id' | 'parceiroId' | 'tipo' | 'horario' | 'venceEm'> | null;
  profissional: Profissional | null; tentados: string[];
};
export type ConviteVisto = { convite: Convite; pedido: Pedido; conflito: boolean };
export type Servico = { pedido: Pedido; atribuicao: Atribuicao; condicoes: NonNullable<Atribuicao['condicoes']> };
export type DadosCadastro = Partial<Pick<Parceiro, 'nome' | 'sobre' | 'bairro' | 'alcanceKm' | 'especialidades' | 'equipamentos' | 'disponibilidade'>> & { cidade?: string };

/** Valores de exemplo para as decisões da gestão. */
const ajusteDe: Record<Exclude<DecisaoOcorrencia, 'sem_mudanca'>, [parte: number, motivo: string]> = {
  retorno_pago: [0.4, 'Retorno de garantia'], ajuste_repasse: [0.1, 'Ajuste combinado'],
};

/**
 * SIMULAÇÃO LOCAL de um servidor, com a equipe própria e os parceiros no mesmo banco. As separações
 * de acesso daqui mostram a regra, mas só um servidor de verdade consegue garanti-la.
 */
export function criarMundoParceiros(dep: Dependencias) {
  const precificar = dep.valor ?? valorDe;
  const base = criarServidorDemo({
    ...dep,
    preparar: async (b) => {
      const m = comFinanceiro(b as Mundo, dep.financeiro ?? financeiroVazio);
      return dep.preparar ? dep.preparar(m) : m;
    },
    depois: (b) => acertar(b as Mundo, dep.agora().toISOString()),
    daEquipe: (b, p) => !(b as Mundo).rede.atribuicoes[p.id],
  });
  const { achar, trocar, em, ocupadas } = base.interno;
  const ctx = (): Contexto => ({ agora: dep.agora(), novoId: dep.novoId });
  const operar = <T,>(acao: (b: Mundo, c: Contexto) => T) =>
    base.interno.operar((b) => {
      const m = b as Mundo;
      vencerConvites(m, ctx());
      return acao(m, ctx());
    });

  const reservas = (b: Mundo, id: string, menos?: string) => reservasDe(id, b.pedidos, b.rede.atribuicoes, menos);
  const publico = (b: Mundo, q: Parceiro, onde: { x: number; y: number }, pecas: Peca[], agora: Date): Profissional => {
    const { disponibilidade: _d, motivo: _m, indicadores: _i, situacao: _s, pausado: _p, ...visivel } = q;
    const dias = diasDoParceiro(q, reservas(b, q.id), pecas.length ? duracaoMinutos(pecas) : 60, agora);
    const valor = precificar(pecas);
    return {
      ...visivel, dias, km: distanciaKm(q, onde), atendeArea: cobre(q, onde), atendePecas: fazTudo(q, pecas),
      centavos: valor.tipo === 'definido' ? valor.centavos : null, proxima: dias.find((d) => d.janelas.length)?.janelas[0] ?? null,
    };
  };
  const serve = (b: Mundo, id: string, p: Pick<Pedido, 'endereco' | 'pecas'>) => {
    const q = acharParceiro(b, id);
    if (!recebeConvites(q) || !cobre(q, localDo(p)) || !fazTudo(q, p.pecas)) throw new ErroApp('PARCEIRO_INDISPONIVEL');
    return q;
  };
  /** Define valor, modo e primeiro convite. Usado no envio e na troca. */
  const chamar = (b: Mundo, p: Pedido, e: Escolha, c: Contexto): Pedido => {
    const a = b.rede.atribuicoes[p.id];
    const q = e.modo === 'escolhido' ? serve(b, e.parceiroId, p) : null;
    if (q && !estaLivre(b, q, p.horario, p.duracaoMin, c.agora, p.id)) throw new ErroApp('HORARIO_OCUPADO');
    const comValor: Pedido = { ...p, valor: p.valor.tipo === 'definido' ? p.valor : precificar(p.pecas) };
    if (comValor.valor.tipo !== 'definido' && !dep.parceiroAntesDoPreco) throw new ErroApp('VALOR_PENDENTE');
    if (!q && !candidatos(b, comValor, c).length) throw new ErroApp(a?.convites.length ? 'PARCEIRO_INDISPONIVEL' : 'HORARIO_OCUPADO');
    b.rede.atribuicoes[p.id] = a ?? { pedidoId: p.id, modo: e.modo, vez: 'parceiro', convites: [], parceiroId: null, condicoes: null, linha: [], avaliacao: null, pago: false };
    b.rede.atribuicoes[p.id].modo = e.modo;
    trocar(b, comValor);
    if (q) convidar(b, comValor, q, c, 'cliente');
    else convidar(b, comValor, candidatos(b, comValor, c)[0], c, 'eco');
    return comValor;
  };

  /** Sem o preço fechado não há o que combinar com um parceiro: o pedido vai primeiro para a gestão. */
  const quemAtende = (b: Mundo, o: { bairro: string; cidade: string }, pecas: Peca[]) => {
    if (dep.daEquipe?.(o, pecas) || (!dep.parceiroAntesDoPreco && pecas.length > 0 && !orcar(pecas).completo)) return [];
    const onde = acharBairro(o.bairro, o.cidade) ?? bairroPadrao;
    return b.rede.parceiros.filter((q) => recebeConvites(q) && cobre(q, onde) && fazTudo(q, pecas));
  };

  const procura = {
    /** Sem ninguém da rede para o bairro e as peças, quem atende é a equipe própria. */
    temQuemAtenda: (o: Onde) => operar((b) => quemAtende(b, o, o.pecas).length > 0),
    profissionais: (o: Onde) =>
      operar((b, c) => {
        const onde = acharBairro(o.bairro, o.cidade) ?? bairroPadrao;
        return b.rede.parceiros.filter(recebeConvites).map((q) => publico(b, q, onde, o.pecas, c.agora));
      }),
    profissional: (id: string, o: Onde) =>
      operar((b, c) => {
        const q = acharParceiro(b, id);
        if (q.situacao !== 'aprovado') throw new ErroApp('PARCEIRO_INDISPONIVEL');
        return publico(b, q, acharBairro(o.bairro, o.cidade) ?? bairroPadrao, o.pecas, c.agora);
      }),
    dias: (id: string, duracao: number, remarcando?: string) =>
      operar((b, c) => diasDoParceiro(acharParceiro(b, id), reservas(b, id, remarcando), duracao, c.agora)),
    /** Horários em que pelo menos uma pessoa da região atende. Sem ninguém, os da equipe própria. */
    diasDaEco: (o: Onde) =>
      operar((b, c): Dia[] => {
        const todos = quemAtende(b, o, o.pecas).map((q) => diasDoParceiro(q, reservas(b, q.id), duracaoMinutos(o.pecas), c.agora));
        if (!todos.length) return diasDisponiveis(ocupadas(b), duracaoMinutos(o.pecas), c.agora, diasDaAgenda);
        return Array.from({ length: diasDaAgenda }, (_, i) => {
          const janelas = new Map(todos.flatMap((d) => d[i].janelas).map((j) => [j.inicio, j]));
          return { data: somarDias(dataLocal(c.agora), i), janelas: [...janelas.values()].sort((x, y) => x.inicio - y.inicio) };
        });
      }),
    enviar: (r: Rascunho, e: Escolha) =>
      operar((b, c) => {
        const existente = base.interno.jaEnviado(b, r);
        if (existente) return existente;
        if (proximaEtapa(r) !== 'revisao' || !r.horario) throw new ErroApp('PEDIDO_INCOMPLETO');
        const propria = (e.modo === 'eco' || (!dep.parceiroAntesDoPreco && !orcar(r.pecas).completo)) && !quemAtende(b, r.endereco, r.pecas).length;
        if (propria && !janelaLivre(r.horario, ocupadas(b), duracaoMinutos(r.pecas), c.agora)) throw new ErroApp('HORARIO_OCUPADO');
        const antes = b.proximo;
        const novo = base.interno.montar(b, { ...r, horario: r.horario }, precificar(r.pecas));
        b.pedidos.push(novo);
        if (propria) return novo;
        try {
          return chamar(b, novo, e, c);
        } catch (erro) {
          b.pedidos.pop();
          b.proximo = antes;
          throw erro;
        }
      }),
    acompanhar: (pedidoId: string) =>
      operar((b, c): Acompanhamento | null => {
        const p = achar(b, pedidoId, true);
        const a = b.rede.atribuicoes[pedidoId];
        if (!a) return null;
        const convite = conviteAberto(a);
        const q = b.rede.parceiros.find((x) => x.id === (a.parceiroId ?? convite?.parceiroId));
        return {
          modo: a.modo, vez: a.vez, linha: a.linha, avaliacao: a.avaliacao, convite: convite && { id: convite.id, parceiroId: convite.parceiroId, tipo: convite.tipo, horario: convite.horario, venceEm: convite.venceEm },
          profissional: q ? publico(b, q, localDo(p), p.pecas, c.agora) : null, tentados: a.convites.map((x) => x.parceiroId),
        };
      }),
    trocar: (pedidoId: string, e: Escolha, horario?: Horario) =>
      operar((b, c) => {
        const p = achar(b, pedidoId, true);
        const a = atribuicaoDe(b, pedidoId);
        if (!['cliente_escolher', 'gestao_distribuir', 'parceiro'].includes(a.vez)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const aberto = conviteAberto(a);
        const h = horario ?? p.horario;
        const novo = chamar(b, { ...p, horario: h, fotosVencemEm: somarDias(h.data, diasDeFoto) }, e, c);
        if (aberto) aberto.estado = 'retirado';
        return novo;
      }),
    aprovar: (pedidoId: string, sim: boolean) =>
      operar((b, c) => {
        const p = achar(b, pedidoId, true);
        const a = atribuicaoDe(b, pedidoId);
        if (a.vez !== 'cliente_aprovar') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        if (!sim) return trocar(b, soltar(b, p, c, 'cliente', 'Cliente pediu outra pessoa'));
        a.vez = 'gestao_confirmar';
        anotar(a, c, 'cliente', 'Cliente aprovou');
        return p;
      }),
    avaliar: (pedidoId: string, v: { nota: number; marcas: string[]; texto: string }) =>
      operar((b) => {
        const p = achar(b, pedidoId, true);
        const a = atribuicaoDe(b, pedidoId);
        if (p.situacao !== 'concluido' || a.avaliacao || !a.parceiroId || v.nota < 1 || v.nota > 5) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const q = acharParceiro(b, a.parceiroId);
        a.avaliacao = { ...v, id: dep.novoId(), em: p.horario.data, autor: 'Cliente Eco Jato', pecas: p.pecas.map((x) => x.tipo).join(',') };
        q.avaliacoes.unshift(a.avaliacao);
        q.resumo = { soma: q.resumo.soma + v.nota, total: q.resumo.total + 1 };
      }),
  };

  /** Antes da confirmação: só bairro e peças. Depois: endereço e primeiro nome. Celular nunca. */
  const paraParceiro = (p: Pedido, a: Atribuicao): Pedido => {
    const liberado = a.vez === 'confirmado' || (a.vez === 'encerrado' && p.situacao !== 'cancelado');
    return {
      ...p, ajudas: [], valor: { tipo: 'sob_consulta' },
      contato: { nome: liberado ? p.contato.nome.split(' ')[0] : '', celular: '' },
      endereco: liberado ? p.endereco : { cep: '', rua: '', numero: '', complemento: '', bairro: p.endereco.bairro, cidade: p.endereco.cidade },
    };
  };
  const meu = (b: Mundo, quem: string, pedidoId: string) => {
    const a = b.rede.atribuicoes[pedidoId];
    if (!a || a.parceiroId !== quem) throw new ErroApp('NAO_ENCONTRADO');
    return { p: achar(b, pedidoId), a };
  };
  const servicoDe = (p: Pedido, a: Atribuicao): Servico => ({
    pedido: paraParceiro(p, a), condicoes: condicoesAtuais(p, a)!,
    atribuicao: { ...a, convites: a.convites.filter((c) => c.parceiroId === a.parceiroId) },
  });

  const convitesDe = (b: Mundo, id: string): ConviteVisto[] =>
    b.pedidos.flatMap((p) => {
      const a = b.rede.atribuicoes[p.id];
      const convite = a && conviteAberto(a);
      if (!convite || convite.parceiroId !== id) return [];
      const fim = convite.horario.fim + p.duracaoMin;
      const conflito = reservas(b, id, p.id).some((r) => r.data === convite.horario.data && r.inicio < fim && convite.horario.inicio < r.fim);
      return [{ convite, pedido: paraParceiro(p, a), conflito }];
    });
  const servicosDe = (b: Mundo, id: string): Servico[] =>
    b.pedidos.flatMap((p) => {
      const a = b.rede.atribuicoes[p.id];
      return a?.parceiroId === id && p.situacao !== 'cancelado' ? [servicoDe(p, a)] : [];
    }).sort((x, y) => x.pedido.horario.data.localeCompare(y.pedido.horario.data) || x.pedido.horario.inicio - y.pedido.horario.inicio);

  const dinheiroDe = (b: Mundo, id: string) => {
    const ganhos = ganhosDe(id, b.pedidos, b.rede, b.financeiro);
    return { ganhos, carteira: carteiraDe(id, ganhos, b.financeiro) };
  };

  const parceiro = {
    /** Tudo o que as abas do parceiro mostram, em uma consulta. */
    inicio: (id: string) => operar((b) => ({ eu: acharParceiro(b, id), convites: convitesDe(b, id), servicos: servicosDe(b, id), ...dinheiroDe(b, id) })),
    todos: () => operar((b) => b.rede.parceiros),
    eu: (id: string) => operar((b) => acharParceiro(b, id)),
    /** Cadastro de prestador ligado a uma conta, se houver. */
    daConta: (dono: string) => operar((b) => b.rede.parceiros.find((q) => q.dono === dono) ?? null),
    /** Uma conta tem um cadastro só. */
    novo: (dono = '') =>
      operar((b) => {
        const aberto = b.rede.parceiros.find((q) => q.dono === dono);
        if (aberto) return aberto;
        const q: Parceiro = {
          id: `novo-${dep.novoId()}`, dono, nome: '', sobre: '', cor: b.rede.parceiros.length % 6, bairro: '', x: bairroPadrao.x, y: bairroPadrao.y, alcanceKm: 6,
          especialidades: [], equipamentos: [], disponibilidade: { dias: [1, 2, 3, 4, 5], inicio: 480, fim: 1080, bloqueios: [] }, pausado: false,
          situacao: 'rascunho', motivo: null, servicos: 0, resumo: { soma: 0, total: 0 }, avaliacoes: [], portfolio: [],
          indicadores: { convites: 0, aceitos: 0, visitas: 0, pontuais: 0, retornos: 0 },
        };
        b.rede.parceiros.push(q);
        return q;
      }),
    salvar: (id: string, { cidade, ...d }: DadosCadastro) =>
      operar((b) => {
        const q = acharParceiro(b, id);
        // Depois de aprovado, só agenda, alcance e apresentação mudam sem nova análise.
        const livre = q.situacao === 'rascunho' || q.situacao === 'ajustes';
        const permitido: DadosCadastro = livre ? d : { sobre: d.sobre ?? q.sobre, alcanceKm: d.alcanceKm ?? q.alcanceKm, disponibilidade: d.disponibilidade ?? q.disponibilidade };
        Object.assign(q, permitido);
        const local = livre && d.bairro ? acharBairro(d.bairro, cidade) : null;
        if (local) Object.assign(q, { x: local.x, y: local.y });
        return q;
      }),
    enviarCadastro: (id: string) =>
      operar((b) => {
        const q = acharParceiro(b, id);
        if (q.situacao !== 'rascunho' && q.situacao !== 'ajustes') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        if (proximaDoCadastro(q) !== 'revisao') throw new ErroApp('CADASTRO_INCOMPLETO');
        q.situacao = 'em_analise';
        q.motivo = null;
        return q;
      }),
    /** O que os donos decidiram no servidor vale mais que a cópia deste aparelho. Nulo: lá ainda não chegou nada. */
    acertarCadastro: (id: string, c: Candidatura | null) =>
      operar((b) => {
        const q = acharParceiro(b, id);
        if (!c) return Object.assign(q, { situacao: 'rascunho', motivo: null });
        if (q.situacao === 'suspenso' && c.situacao === 'aprovado') return q;
        const mudou = q.situacao !== c.situacao;
        Object.assign(q, { situacao: c.situacao, motivo: c.motivo });
        if (!mudou) return q;
        const { nome, sobre, bairro, cidade, alcanceKm, especialidades, equipamentos, dias, inicio, fim } = c.dados, local = acharBairro(bairro, cidade);
        return Object.assign(q, { nome, sobre, bairro, alcanceKm, especialidades, equipamentos, disponibilidade: { ...q.disponibilidade, dias, inicio, fim } }, local && { x: local.x, y: local.y });
      }),
    pausar: (id: string, pausado: boolean) => operar((b) => Object.assign(acharParceiro(b, id), { pausado })),
    convites: (id: string) => operar((b) => convitesDe(b, id)),
    aceitar: (id: string, pedidoId: string, conviteId: string) => operar((b, c) => void trocar(b, aceitarConvite(b, achar(b, pedidoId), acharParceiro(b, id), conviteId, c))),
    recusar: (id: string, pedidoId: string, conviteId: string, motivo: string) =>
      operar((b, c) => {
        const a = atribuicaoDe(b, pedidoId);
        const convite = a.convites.find((x) => x.id === conviteId && x.parceiroId === id);
        if (!convite) throw new ErroApp('NAO_ENCONTRADO');
        if (convite.estado === 'recusado') return;
        if (convite.estado !== 'aberto') throw new ErroApp('CONVITE_ENCERRADO');
        const q = acharParceiro(b, id);
        q.indicadores.convites++;
        // O cliente vê que não deu; o motivo fica com a gestão.
        anotar(a, c, 'parceiro', convite.tipo === 'novo' ? `${q.nome} não pode atender` : 'Novo horário não deu. Vale o anterior.');
        fecharConvite(b, achar(b, pedidoId), convite, 'recusado', c, motivo);
      }),
    desistir: (id: string, pedidoId: string, motivo: string) =>
      operar((b, c) => {
        const { p, a } = meu(b, id, pedidoId);
        const convite = a.convites.findLast((x) => x.parceiroId === id && x.estado === 'aceito');
        if (convite) convite.motivo = motivo;
        trocar(b, soltar(b, p, c, 'parceiro', `${acharParceiro(b, id).nome} não vai poder ir`));
      }),
    servicos: (id: string) => operar((b) => servicosDe(b, id)),
    servico: (id: string, pedidoId: string) => operar((b) => { const { p, a } = meu(b, id, pedidoId); return servicoDe(p, a); }),
    registrar: (id: string, acao: AcaoEquipe) =>
      operar((b) => {
        const { p: antes, a } = meu(b, id, acao.pedidoId);
        if (antes.acoesAplicadas.includes(acao.id)) return paraParceiro(antes, a);
        if (a.vez !== 'confirmado') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        let depois = aplicarAcao(antes, acao);
        const q = acharParceiro(b, id);
        if (depois.situacao === 'no_local' && antes.situacao !== 'no_local') {
          const limite = new Date(`${antes.horario.data}T00:00:00`).getTime() + antes.horario.fim * 60_000;
          q.indicadores.visitas++;
          if (new Date(acao.em).getTime() <= limite) q.indicadores.pontuais++;
        }
        if (depois.situacao === 'concluido') {
          depois = base.interno.guardarMoveis(b, depois);
          q.servicos++;
        }
        if (encerrado(depois.situacao)) encerrarAtribuicao(b, depois.id);
        return paraParceiro(trocar(b, depois), a);
      }),
    contestar: (id: string, pedidoId: string, texto: string) =>
      operar((b) => {
        meu(b, id, pedidoId);
        if (b.rede.ocorrencias.some((o) => o.pedidoId === pedidoId && o.tipo === 'repasse' && !o.decisao)) return;
        b.rede.ocorrencias.push({ id: dep.novoId(), tipo: 'repasse', pedidoId, parceiroId: id, texto, em: em(), decisao: null });
      }),
    ganhos: (id: string) => operar((b) => dinheiroDe(b, id).ganhos),
    carteira: (id: string) => operar((b) => dinheiroDe(b, id).carteira),
    /** O que aparece logo depois de encerrar a visita. */
    conclusao: (id: string, pedidoId: string) =>
      operar((b) => {
        const { p } = meu(b, id, pedidoId);
        const { ganhos, carteira } = dinheiroDe(b, id);
        return { pedido: { numero: p.numero, pecas: p.pecas, situacao: p.situacao }, ganho: ganhos.find((g) => g.id === pedidoId) ?? null, disponivel: carteira.saldos.disponivel };
      }),
    /** `chave` nasce na tela de revisão: repetir depois de uma queda devolve o mesmo resgate. */
    resgatar: (id: string, chave: string, centavos: number) => operar((b) => pedirResgate(b.financeiro, { parceiroId: id, chave, centavos, id: dep.novoId(), agora: em() })),
    resgate: (id: string, resgateId: string) =>
      operar((b) => {
        const r = b.financeiro.resgates.find((x) => (x.id === resgateId || x.chave === resgateId) && x.parceiroId === id);
        if (!r) throw new ErroApp('NAO_ENCONTRADO');
        return r;
      }),
  };

  const gestaoParceiros = {
    painel: () => operar((b) => ({ rede: b.rede, pedidos: b.pedidos.filter((p) => b.rede.atribuicoes[p.id]), financeiro: b.financeiro })),
    contaEcoJato: () => operar((b) => contaEcoJato(b)),
    candidatos: (pedidoId: string) => operar((b, c) => candidatos(b, achar(b, pedidoId), c)),
    decidirCadastro: (id: string, situacao: Extract<SituacaoCadastro, 'aprovado' | 'ajustes' | 'recusado' | 'suspenso'>, motivo: string | null = null) =>
      operar((b, c) => {
        const q = acharParceiro(b, id);
        const de: Record<typeof situacao, SituacaoCadastro[]> = { aprovado: ['em_analise', 'suspenso'], ajustes: ['em_analise'], recusado: ['em_analise'], suspenso: ['aprovado'] };
        if (!de[situacao].includes(q.situacao)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        q.situacao = situacao;
        q.motivo = motivo;
        if (situacao !== 'suspenso') return q;
        for (const p of [...b.pedidos]) {
          const a = b.rede.atribuicoes[p.id];
          const convite = a && conviteAberto(a);
          if (a?.parceiroId === id && ['enviado', 'confirmado'].includes(p.situacao)) trocar(b, soltar(b, p, c, 'gestao', `${q.nome} saiu da agenda`));
          else if (convite?.parceiroId === id) { convite.estado = 'retirado'; buscarOutro(b, p, c); }
        }
        return q;
      }),
    confirmar: (pedidoId: string) =>
      operar((b, c) => {
        const p = achar(b, pedidoId);
        const a = atribuicaoDe(b, pedidoId);
        if (a.vez !== 'gestao_confirmar') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        a.vez = 'confirmado';
        anotar(a, c, 'gestao', 'Visita confirmada');
        return trocar(b, { ...p, situacao: 'confirmado', historico: [...p.historico, { situacao: 'confirmado', em: em(), por: 'gestao' }] });
      }),
    distribuir: (pedidoId: string, parceiroId: string) =>
      operar((b, c) => {
        const p = achar(b, pedidoId);
        const a = atribuicaoDe(b, pedidoId);
        if (a.vez !== 'gestao_distribuir') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const q = serve(b, parceiroId, p);
        if (!estaLivre(b, q, p.horario, p.duracaoMin, c.agora, p.id)) throw new ErroApp('HORARIO_OCUPADO');
        convidar(b, p, q, c, 'gestao');
      }),
    mudarComissao: (pct: number) => operar((b) => void (b.rede.comissaoPct = Math.min(50, Math.max(0, pct)))),
    /** Só a ida de visita perdida depende da gestão. Serviço feito libera quando o pagamento do cliente é liberado. */
    liberarIda: (pedidoId: string) =>
      operar((b) => {
        const p = achar(b, pedidoId);
        const a = atribuicaoDe(b, pedidoId);
        if (p.situacao !== 'nao_realizado' || !a.parceiroId || a.pago) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        if (b.rede.ocorrencias.some((o) => o.pedidoId === pedidoId && !o.decisao && o.tipo !== 'duvida')) throw new ErroApp('REVISAO_PENDENTE');
        liberarIda(b, p, a.parceiroId, em());
      }),
    decidirOcorrencia: (id: string, decisao: DecisaoOcorrencia) =>
      operar((b) => {
        const o = b.rede.ocorrencias.find((x) => x.id === id);
        if (!o) throw new ErroApp('NAO_ENCONTRADO');
        if (o.decisao) return;
        o.decisao = decisao;
        const p = achar(b, o.pedidoId);
        trocar(b, { ...p, ajudas: p.ajudas.map((x) => ({ ...x, respondida: true })) });
        if (decisao === 'sem_mudanca') return;
        const c = condicoesAtuais(p, atribuicaoDe(b, o.pedidoId));
        const [parte, motivo] = ajusteDe[decisao];
        b.rede.ajustes.push({ id: dep.novoId(), pedidoId: o.pedidoId, parceiroId: o.parceiroId, centavos: Math.round((c?.repasse ?? 0) * parte), motivo });
        if (decisao === 'retorno_pago') acharParceiro(b, o.parceiroId).indicadores.retornos++;
      }),
  };

  const cancelar = (id: string, papel: 'cliente' | 'gestao') =>
    operar((b, c) => {
      const p = trocar(b, mudarSituacao(achar(b, id, papel === 'cliente'), 'cancelado', papel, em()));
      const a = b.rede.atribuicoes[id];
      if (a) anotar(a, c, papel, 'Pedido cancelado');
      encerrarAtribuicao(b, id);
      return p;
    });
  const cliente: ServidorCliente = {
    ...base.cliente,
    cancelar: (id) => cancelar(id, 'cliente'),
    aceitarOrcamento: (id) =>
      operar((b, c) => {
        const a = b.rede.atribuicoes[id];
        if (a && a.vez !== 'gestao_confirmar') throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const p = trocar(b, mudarSituacao(achar(b, id, true), 'confirmado', 'cliente', em()));
        if (a) { a.vez = 'confirmado'; anotar(a, c, 'cliente', 'Cliente aceitou o valor'); }
        return p;
      }),
    dias: async (duracao, remarcando) => {
      const doParceiro = remarcando && (await operar((b, c) => {
        const a = b.rede.atribuicoes[remarcando];
        const id = a && (a.parceiroId ?? conviteAberto(a)?.parceiroId);
        return id ? diasDoParceiro(acharParceiro(b, id), reservas(b, id, remarcando), duracao, c.agora) : null;
      }));
      return doParceiro || base.cliente.dias(duracao, remarcando);
    },
    remarcar: async (id, h) => {
      const comParceiro = await operar((b, c) => {
        const p = achar(b, id, true);
        const a = b.rede.atribuicoes[id];
        if (!a) return null;
        const aberto = conviteAberto(a);
        const quem = a.parceiroId ?? aberto?.parceiroId;
        if (!podeRemarcar(p.situacao) || !quem) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
        const q = acharParceiro(b, quem);
        if (!estaLivre(b, q, h, p.duracaoMin, c.agora, id)) throw new ErroApp('HORARIO_OCUPADO');
        if (aberto) aberto.estado = 'retirado';
        if (a.parceiroId) { convidar(b, p, q, c, 'cliente', 'remarcacao', h); return p; }
        const novo = trocar(b, { ...p, horario: h, fotosVencemEm: somarDias(h.data, diasDeFoto) });
        convidar(b, novo, q, c, aberto!.origem);
        return novo;
      });
      return comParceiro ?? base.cliente.remarcar(id, h);
    },
    pedirAjuda: async (x) => {
      const p = await base.cliente.pedirAjuda(x);
      await operar((b) => {
        const a = b.rede.atribuicoes[x.pedidoId];
        if (!a?.parceiroId) return;
        b.rede.ocorrencias.push({ id: dep.novoId(), tipo: p.situacao === 'concluido' ? 'garantia' : 'duvida', pedidoId: p.id, parceiroId: a.parceiroId, texto: x.texto || x.assunto, em: em(), decisao: null });
      });
      return p;
    },
  };
  const gestao: typeof base.gestao = { ...base.gestao, cancelar: (id) => cancelar(id, 'gestao') };
  const pagamento = (pedidoId: string) => operar((b) => pagamentoDoCliente(achar(b, pedidoId, true), b.financeiro));

  /** O que um servidor faria ao receber os avisos do provedor de pagamento. Nenhuma tela chama isto. */
  const provedor = {
    cobranca: (pedidoId: string, aviso: AvisoDoProvedor) =>
      operar((b) => {
        const c = b.financeiro.cobrancas[pedidoId];
        if (!c) throw new ErroApp('NAO_ENCONTRADO');
        avisarCobranca(c, aviso, em());
      }),
    resgate: (id: string, estado: EstadoResgate) => operar((b) => responderResgate(b.financeiro, id, estado, em())),
  };
  const conta = {
    /** Lê e atualiza o banco sem depender de rede. */
    abrir: async () => void (await base.interno.carregar()),
    /** Pedido feito sem conta passa para a conta do mesmo celular, já confirmado por código. */
    juntarVisitante: (contaId: string, celular: string) =>
      operar((b) => {
        if (!celular) return 0;
        const meus = b.pedidos.filter((p) => p.clienteId === VISITANTE && p.contato.celular === celular);
        const moveis = new Set(meus.flatMap((p) => p.pecas.map((x) => x.movelId)));
        meus.forEach((p) => { p.clienteId = contaId; });
        b.moveis.forEach((m) => { if (m.clienteId === VISITANTE && moveis.has(m.id)) m.clienteId = contaId; });
        return meus.length;
      }),
  };

  return { cliente: { ...cliente, pagamento }, gestao, equipe: base.equipe, demo: base.demo, procura, parceiro, gestaoParceiros, provedor, conta, interno: { operar } };
}
export type MundoParceiros = ReturnType<typeof criarMundoParceiros>;
