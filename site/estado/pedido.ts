'use client';
import { diasDisponiveis, type Dia } from '@/dominio/agenda';
import { novaPeca } from '@/dominio/catalogo';
import { duracaoMinutos } from '@/dominio/estimativa';
import { ErroApp } from '@/dominio/erro';
import { faltaFoto, guardarPeca, proximaEtapa } from '@/dominio/rascunho';
import type { Peca, Pedido, Rascunho, TipoPeca, Valor } from '@/dominio/tipos';
import { acharBairro, bairroPadrao, naoServePor, precoDasPecas } from '@/parceiros/dominio/regras';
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
export const chaveDe = (r: Pick<Rascunho, 'endereco' | 'pecas'>) => `${r.endereco.bairro}${r.endereco.cidade}${r.pecas.map((p) => p.tipo + p.quantidade).join()}`;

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

/** Sem ninguém da rede, não há tabela aprovada: o valor vem da empresa. */
export function useValor(r: Rascunho): Valor {
  const escolha = useRascunho((s) => s.escolha);
  const { dados } = useTemQuemAtenda(r);
  if (!r.pecas.length || !r.endereco.cep || !dados) return { tipo: 'sob_consulta' };
  return { tipo: 'definido', centavos: precoDasPecas(r.pecas, escolha?.modo === 'escolhido' ? escolha.fator : 1), origem: 'exemplo' };
}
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
export const diasDeAtendimento = () => diasDisponiveis([], 60, new Date(), 14);
