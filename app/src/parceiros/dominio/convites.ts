import { dataLocal, somarDias } from '@/dominio/agenda';
import { ErroApp } from '@/dominio/erro';
import { diasDeFoto } from '@/dominio/fotos';
import { encerrado } from '@/dominio/situacao';
import type { Horario, Pedido } from '@/dominio/tipos';
import { acharBairro, bairroPadrao, calcularCondicoes, cobre, diasDoParceiro, distanciaKm, fazTudo, livreEm, recebeConvites, reservasDe } from './regras';
import type { Atribuicao, Condicoes, Convite, Mundo, Parceiro, Passagem, Vez } from './tipos';

export type Contexto = { agora: Date; novoId(): string };
/** Regra de exemplo, a definir com os sócios. */
export const regrasConvite = { minutos: 30, tentativas: 3 };

export function acharParceiro(b: Mundo, id: string): Parceiro {
  const p = b.rede.parceiros.find((x) => x.id === id);
  if (!p) throw new ErroApp('PARCEIRO_INDISPONIVEL');
  return p;
}
export function atribuicaoDe(b: Mundo, pedidoId: string): Atribuicao {
  const a = b.rede.atribuicoes[pedidoId];
  if (!a) throw new ErroApp('NAO_ENCONTRADO');
  return a;
}
export const conviteAberto = (a: Pick<Atribuicao, 'convites'>) => a.convites.find((c) => c.estado === 'aberto') ?? null;
export const localDo = (p: Pick<Pedido, 'endereco'>) => acharBairro(p.endereco.bairro, p.endereco.cidade) ?? bairroPadrao;
export const anotar = (a: Atribuicao, ctx: Contexto, por: Passagem['por'], texto: string) => void a.linha.push({ em: ctx.agora.toISOString(), por, texto });

export const condicoesPara = (b: Mundo, parceiro: Parceiro, p: Pedido, pct = b.rede.comissaoPct): Condicoes =>
  calcularCondicoes(p.valor.tipo === 'definido' ? (p.valor.subtotal ?? p.valor.centavos) : 0, pct, distanciaKm(parceiro, localDo(p)), p.pecas, p.duracaoMin);

/** Livre para convite: agenda, bloqueios, reservas e antecedência. */
export const estaLivre = (b: Mundo, q: Parceiro, h: Horario, duracao: number, agora: Date, menos?: string) =>
  livreEm(diasDoParceiro(q, reservasDe(q.id, b.pedidos, b.rede.atribuicoes, menos), duracao, agora), h);

export const candidatos = (b: Mundo, p: Pedido, ctx: Contexto) => {
  const onde = localDo(p);
  const jaForam = new Set(b.rede.atribuicoes[p.id]?.convites.map((c) => c.parceiroId));
  return b.rede.parceiros
    .filter((q) => !jaForam.has(q.id) && recebeConvites(q) && cobre(q, onde) && fazTudo(q, p.pecas) && estaLivre(b, q, p.horario, p.duracaoMin, ctx.agora, p.id))
    // De 2 em 2 km; no empate, quem fez menos serviços vai primeiro.
    .sort((x, y) => Math.floor(distanciaKm(x, onde) / 2) - Math.floor(distanciaKm(y, onde) / 2) || x.servicos - y.servicos);
};

/** Convite não passa da hora da visita. */
const minutosAte = (h: Horario, agora: Date) => (Date.parse(h.data) - Date.parse(dataLocal(agora))) / 60_000 + h.inicio - agora.getHours() * 60 - agora.getMinutes();

export function convidar(b: Mundo, p: Pedido, q: Parceiro, ctx: Contexto, origem: Convite['origem'], tipo: Convite['tipo'] = 'novo', horario = p.horario) {
  const a = atribuicaoDe(b, p.id);
  const convite: Convite = {
    id: ctx.novoId(), parceiroId: q.id, tipo, origem, horario,
    condicoes: condicoesPara(b, q, p),
    criadoEm: ctx.agora.toISOString(),
    venceEm: new Date(ctx.agora.getTime() + Math.min(regrasConvite.minutos, minutosAte(horario, ctx.agora)) * 60_000).toISOString(),
    estado: 'aberto', motivo: null,
  };
  a.convites.push(convite);
  if (tipo === 'novo') a.vez = 'parceiro';
  anotar(a, ctx, tipo === 'novo' ? 'sistema' : 'cliente', tipo === 'novo' ? `Convite enviado a ${q.nome}` : 'Novo horário pedido');
  return convite;
}

/** Ninguém confirmado: decide de quem é a vez agora. */
export function buscarOutro(b: Mundo, p: Pedido, ctx: Contexto) {
  const a = atribuicaoDe(b, p.id);
  a.parceiroId = null;
  a.condicoes = null;
  let vez: Vez = 'cliente_escolher';
  if (a.modo === 'eco') {
    vez = 'gestao_distribuir';
    const proximo = a.convites.length < regrasConvite.tentativas ? candidatos(b, p, ctx)[0] : undefined;
    if (proximo) return void convidar(b, p, proximo, ctx, 'eco');
    anotar(a, ctx, 'sistema', 'Procurando com a gestão');
  }
  a.vez = vez;
}

export function fecharConvite(b: Mundo, p: Pedido, c: Convite, estado: Convite['estado'], ctx: Contexto, motivo: string | null = null) {
  c.estado = estado;
  c.motivo = motivo;
  if (c.tipo === 'novo' && (estado === 'recusado' || estado === 'vencido')) buscarOutro(b, p, ctx);
}

/** Convite tem prazo: passado o prazo, a busca anda sozinha. */
export function vencerConvites(b: Mundo, ctx: Contexto, todos = false) {
  for (const p of b.pedidos) {
    const c = b.rede.atribuicoes[p.id] && conviteAberto(b.rede.atribuicoes[p.id]);
    if (!c || (!todos && new Date(c.venceEm) > ctx.agora)) continue;
    anotar(b.rede.atribuicoes[p.id], ctx, 'sistema', c.tipo === 'novo' ? 'O convite venceu sem resposta' : 'Novo horário sem resposta. Vale o anterior.');
    b.rede.parceiros.find((q) => q.id === c.parceiroId)!.indicadores.convites++;
    fecharConvite(b, p, c, 'vencido', ctx);
  }
}

export function aceitarConvite(b: Mundo, p: Pedido, q: Parceiro, conviteId: string, ctx: Contexto): Pedido {
  const a = atribuicaoDe(b, p.id);
  const c = a.convites.find((x) => x.id === conviteId && x.parceiroId === q.id);
  if (!c) throw new ErroApp('NAO_ENCONTRADO');
  if (c.estado === 'aceito') return p; // Resposta perdida: aceitar de novo não muda nada.
  if (c.estado !== 'aberto') throw new ErroApp('CONVITE_ENCERRADO');
  if (q.situacao !== 'aprovado') throw new ErroApp('PARCEIRO_INDISPONIVEL');
  const fim = c.horario.fim + p.duracaoMin;
  // As reservas já trazem o tempo de estrada dos dois lados.
  const conflito = reservasDe(q.id, b.pedidos, b.rede.atribuicoes, p.id).some((r) => r.data === c.horario.data && r.inicio < fim && c.horario.inicio < r.fim);
  if (conflito) throw new ErroApp('HORARIO_OCUPADO');
  c.estado = 'aceito';
  q.indicadores.convites++;
  q.indicadores.aceitos++;
  anotar(a, ctx, 'parceiro', c.tipo === 'novo' ? `${q.nome} aceitou` : `${q.nome} aceitou o novo horário`);
  if (c.tipo === 'remarcacao') return { ...p, horario: c.horario, fotosVencemEm: somarDias(c.horario.data, diasDeFoto) };
  a.parceiroId = q.id;
  a.condicoes = c.condicoes;
  a.vez = c.origem === 'cliente' ? 'gestao_confirmar' : 'cliente_aprovar';
  return p;
}

/** Sai de um serviço já aceito (desistência, suspensão ou nome recusado pelo cliente). */
export function soltar(b: Mundo, p: Pedido, ctx: Contexto, por: Passagem['por'], texto: string): Pedido {
  const a = atribuicaoDe(b, p.id);
  if (!a.parceiroId || encerrado(p.situacao) || !['enviado', 'confirmado'].includes(p.situacao)) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
  const aberto = conviteAberto(a);
  if (aberto) aberto.estado = 'retirado';
  anotar(a, ctx, por, texto);
  const novo: Pedido = p.situacao === 'enviado' ? p : { ...p, situacao: 'enviado', historico: [...p.historico, { situacao: 'enviado', em: ctx.agora.toISOString(), por: 'gestao' }] };
  buscarOutro(b, novo, ctx);
  return novo;
}

export function encerrarAtribuicao(b: Mundo, pedidoId: string) {
  const a = b.rede.atribuicoes[pedidoId];
  if (!a) return;
  a.convites.forEach((c) => { if (c.estado === 'aberto') c.estado = 'retirado'; });
  a.vez = 'encerrado';
}
