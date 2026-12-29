import type { Pedido } from '@/dominio/tipos';
import { bairros, type Bairro } from '../dados/bairros';
import { condicoesAtuais } from './ganhos';
import { nomeDaOcorrencia } from './nomes';
import { cobre, doServidor, recebeConvites } from './regras';
import type { Parceiro, Rede } from './tipos';

export type Pendencia = { id: string; peso: number; titulo: string; apoio: string; rota: string; quando: string };

/** O que espera a gestão na rede, do mais urgente ao menos. Cada item leva direto à decisão. */
export function pendencias(rede: Rede, pedidos: Pedido[]): Pendencia[] {
  const nome = (id: string | null) => rede.parceiros.find((p) => p.id === id)?.nome ?? '';
  const lista: Pendencia[] = [];
  for (const p of pedidos) {
    const a = rede.atribuicoes[p.id];
    if (!a || p.situacao === 'cancelado') continue;
    const comum = { apoio: `${p.endereco.bairro}. ${p.numero}`, quando: p.horario.data, rota: `/gestao/parceiros/servico/${p.id}` };
    if (p.divergencia?.estado === 'aguardando_gestao') lista.push({ ...comum, id: `d-${p.id}`, peso: 0, titulo: 'Peça diferente, parceiro esperando', rota: `/gestao/${p.id}` });
    if (a.vez === 'gestao_distribuir') lista.push({ ...comum, id: `s-${p.id}`, peso: 1, titulo: 'Pedido sem prestador' });
    if (a.vez === 'gestao_confirmar') lista.push({ ...comum, id: `c-${p.id}`, peso: 2, titulo: `Confirmar ${nome(a.parceiroId)}` });
  }
  for (const o of rede.ocorrencias) {
    if (!o.decisao) lista.push({ id: o.id, peso: 3, titulo: nomeDaOcorrencia[o.tipo], apoio: `${nome(o.parceiroId)}. ${o.texto}`, rota: `/gestao/parceiros/servico/${o.pedidoId}`, quando: o.em });
  }
  for (const p of rede.parceiros) {
    if (p.situacao === 'em_analise' && !doServidor(p)) lista.push({ id: `p-${p.id}`, peso: 4, titulo: `Cadastro de ${p.nome}`, apoio: `${p.bairro}, até ${p.alcanceKm} km`, rota: `/gestao/parceiros/cadastro/${p.id}`, quando: '' });
  }
  return lista.sort((x, y) => x.peso - y.peso || x.quando.localeCompare(y.quando));
}

/** Quantas pessoas ativas chegam em cada bairro, do menos coberto ao mais. */
export function coberturaPorBairro(parceiros: Parceiro[]): (Bairro & { quantos: number })[] {
  const ativos = parceiros.filter(recebeConvites);
  return bairros.map((b) => ({ ...b, quantos: ativos.filter((p) => cobre(p, b)).length })).sort((x, y) => x.quantos - y.quantos || x.nome.localeCompare(y.nome));
}

/** Refaz a conta dos serviços vivos com outra comissão, sem mudar nada do que já foi combinado. */
export function simularComissao(rede: Rede, pedidos: Pedido[], pct: number) {
  const s = { servicos: 0, bruto: 0, comissao: 0, repasse: 0, liquido: 0, minutos: 0 };
  for (const p of pedidos) {
    const a = rede.atribuicoes[p.id];
    const c = a && condicoesAtuais(p, a);
    if (!c || p.situacao === 'cancelado' || p.situacao === 'nao_realizado') continue;
    const comissao = Math.round((c.bruto * pct) / 100);
    s.servicos++;
    s.bruto += c.bruto;
    s.comissao += comissao;
    s.repasse += c.bruto - comissao;
    s.liquido += c.bruto - comissao - c.deslocamento - c.insumos;
    s.minutos += c.servicoMin + c.estradaMin;
  }
  return { ...s, porHora: s.minutos ? Math.round(s.liquido / (s.minutos / 60)) : 0 };
}

/** Pedidos de parceiros têm tela própria. Na gestão comum só fica o que precisa dela. */
export function daGestaoComum(rede: Rede, pedidos: Pedido[]): Pedido[] {
  return pedidos.filter((p) =>
    !rede.atribuicoes[p.id] || p.divergencia?.estado === 'aguardando_gestao' ||
    (p.ajudas.some((x) => !x.respondida) && !rede.ocorrencias.some((o) => o.pedidoId === p.id && !o.decisao)));
}

export const porcento = (parte: number, todo: number) => (todo ? `${Math.round((parte / todo) * 100)}%` : '–');
