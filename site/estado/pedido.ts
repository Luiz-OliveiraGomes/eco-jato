'use client';
import { useMemo } from 'react';
import { diasDaAgenda, diasDisponiveis, type Dia } from '@/dominio/agenda';
import { novaPeca } from '@/dominio/catalogo';
import { duracaoMinutos } from '@/dominio/estimativa';
import { ErroApp } from '@/dominio/erro';
import { faltaFoto, guardarPeca, perderHorario, proximaEtapa } from '@/dominio/rascunho';
import type { Peca, Pedido, Rascunho, TipoPeca, Valor } from '@/dominio/tipos';
import { valorDe } from '@/dominio/precos';
import type { Parceiro } from '@/parceiros/dominio/tipos';
import { acharBairro, bairroPadrao, naoServePor } from '@/parceiros/dominio/regras';
import { useConsulta } from './consulta';
import { useRascunho, type EscolhaFeita } from './rascunho';
import { enviaPedido, novoId, servidor } from './servidor';

export type Passo = 'pecas' | 'local' | 'quem' | 'horario' | 'contato' | 'revisao';
export const passos: Passo[] = ['pecas', 'local', 'quem', 'horario', 'contato', 'revisao'];
export const nomeDoPasso: Record<Passo, string> = { pecas: 'Peças', local: 'Local', quem: 'Quem limpa', horario: 'Horário', contato: 'Contato', revisao: 'Revisão' };

export const escolhaServe = (e: EscolhaFeita | null, r: Rascunho) => !!e && (e.modo === 'eco' || !naoServePor(e, r.endereco, r.pecas));
export const ondeDe = (r: Pick<Rascunho, 'endereco' | 'pecas'>) => {
  const b = acharBairro(r.endereco.bairro, r.endereco.cidade) ?? bairroPadrao;
  return { bairro: b.nome, cidade: b.cidade, pecas: r.pecas };
};
export const chaveDe = (r: Pick<Rascunho, 'endereco' | 'pecas'>) => `${r.endereco.bairro}${r.endereco.cidade}${JSON.stringify(r.pecas.map((p) => [p.tipo, p.quantidade, p.opcoes, p.sinais]))}`;

/** Até onde o pedido já está completo. Ninguém entra em uma etapa sem ter passado pelas anteriores. */
export function passoQueFalta(r: Rascunho, e: EscolhaFeita | null): Passo {
  const etapa = proximaEtapa(r);
  // As fotos ficam junto das peças; por isso são conferidas antes do local.
  if (etapa === 'pecas' || etapa === 'fotos' || r.pecas.some(faltaFoto)) return 'pecas';
  if (etapa === 'local') return 'local';
  if (!escolhaServe(e, r)) return 'quem';
  return etapa;
}

export const diasDaEscolha = (r: Rascunho, e: EscolhaFeita | null): Promise<Dia[]> =>
  e?.modo === 'escolhido' ? servidor.procura.dias(e.parceiroId, duracaoMinutos(r.pecas)) : servidor.procura.diasDaEco(ondeDe(r));
/** Alguém da rede atende este bairro e estas peças? Nulo enquanto não se sabe. */
export const useTemQuemAtenda = (r: Rascunho) => useConsulta(() => servidor.procura.temQuemAtenda(ondeDe(r)), chaveDe(r));

/** O preço é da tabela, igual para quem quer que vá. */
export const useValor = (r: Rascunho): Valor => useMemo(() => valorDe(r.pecas), [r.pecas]);
export async function horarioAindaLivre(r: Rascunho, e: EscolhaFeita | null) {
  const h = r.horario!;
  return (await diasDaEscolha(r, e)).some((d) => d.data === h.data && d.janelas.some((j) => j.inicio === h.inicio));
}
export async function enviarPedido(r: Rascunho, e: EscolhaFeita | null): Promise<Pedido> {
  if (!enviaPedido) throw new ErroApp('SEM_SERVIDOR');
  return servidor.procura.enviar(r, e?.modo === 'escolhido' ? { modo: 'escolhido', parceiroId: e.parceiroId } : { modo: 'eco' });
}

export function juntarPeca(tipo: TipoPeca, mais: Partial<Peca> = {}) {
  const peca = { ...novaPeca(tipo, novoId()), ...mais };
  // Peça a mais pode não caber no horário que estava marcado: a etapa de horário confere de novo.
  useRascunho.getState().alterar((r) => guardarPeca(r, peca));
  return peca.id;
}
/** Repete as peças de um pedido antigo, sem fotos nem manchas daquela vez. */
export const repetirPecas = (pecas: Peca[]) =>
  pecas.forEach(({ tipo, opcoes, quantidade, movelId, descricao }) => juntarPeca(tipo, { opcoes, quantidade, movelId, descricao: tipo === 'outro' ? descricao : '' }));
export const diasDeAtendimento = () => diasDisponiveis([], 60, new Date(), diasDaAgenda);

/** Trocar de pessoa derruba o horário: a agenda é outra. */
export function escolherPessoa(p: Pick<Parceiro, 'id' | 'nome' | 'cor' | 'especialidades' | 'x' | 'y' | 'alcanceKm'>) {
  const { escolha, alterar } = useRascunho.getState();
  if (escolha?.modo !== 'escolhido' || escolha.parceiroId !== p.id) alterar(perderHorario);
  useRascunho.setState({ escolha: { modo: 'escolhido', parceiroId: p.id, nome: p.nome, cor: p.cor, especialidades: p.especialidades, x: p.x, y: p.y, alcanceKm: p.alcanceKm } });
}
