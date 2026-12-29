'use client';
import { useMemo } from 'react';
import { diasDaAgenda, diasDisponiveis, type Dia } from '@/dominio/agenda';
import { faltaEscolher, novaPeca } from '@/dominio/catalogo';
import { comboCamaSofa, valorComCombo } from '@/dominio/combos';
import { faltaFoto, guardarPeca, mudarQuantidade, perderHorario, proximaEtapa, validarContato } from '@/dominio/rascunho';
import type { Endereco, Peca, Pedido, Rascunho, TipoPeca, Valor } from '@/dominio/tipos';
import type { Parceiro } from '@/parceiros/dominio/tipos';
import { naoServePor } from '@/parceiros/dominio/regras';
import { useConsulta } from './consulta';
import { useRascunho, type EscolhaFeita } from './rascunho';
import { novoId, servidor } from './servidor';

export type Passo = 'pecas' | 'local' | 'quem' | 'horario' | 'contato' | 'revisao';
export const passos: Passo[] = ['pecas', 'local', 'quem', 'horario', 'contato', 'revisao'];
export const nomeDoPasso: Record<Passo, string> = { pecas: 'Peças', local: 'Endereço', quem: 'Quem limpa', horario: 'Horário', contato: 'Contato', revisao: 'Revisão' };

export const escolhaServe = (e: EscolhaFeita | null, r: Rascunho) => !!e && (e.modo === 'eco' || !naoServePor(e, r.endereco, r.pecas));
export const ondeDe = (r: Pick<Rascunho, 'endereco' | 'pecas'>) => ({ bairro: r.endereco.bairro, cidade: r.endereco.cidade, pecas: r.pecas });
export const chaveDe = (r: Pick<Rascunho, 'endereco' | 'pecas'>) => `${r.endereco.bairro}${r.endereco.cidade}${JSON.stringify(r.pecas.map((p) => [p.tipo, p.quantidade, p.opcoes, p.sinais]))}`;

/** O endereço inteiro fica na etapa dele, para a de contato pedir só nome e celular. */
export function errosDoEndereco(e: Endereco): { rua?: string; numero?: string; bairro?: string } {
  const { rua, numero } = validarContato({ nome: '', celular: '' }, e);
  return { ...(rua && { rua }), ...(numero && { numero }), ...(!e.bairro.trim() && { bairro: 'Escreva o bairro' }) };
}

/** Até onde o pedido já está completo. Ninguém entra em uma etapa sem ter passado pelas anteriores. */
export function passoQueFalta(r: Rascunho, e: EscolhaFeita | null): Passo {
  const etapa = proximaEtapa(r);
  // As fotos ficam junto das peças; por isso são conferidas antes do local.
  if (etapa === 'pecas' || etapa === 'fotos' || r.pecas.some(faltaFoto)) return 'pecas';
  if (etapa === 'local' || Object.keys(errosDoEndereco(r.endereco)).length) return 'local';
  if (!escolhaServe(e, r)) return 'quem';
  return etapa;
}

export const diasDaEscolha = (r: Rascunho, e: EscolhaFeita | null): Promise<Dia[]> =>
  e?.modo === 'escolhido' ? servidor.procura.dias(e.parceiroId, r.pecas) : servidor.procura.diasDaEco(ondeDe(r));
/** Alguém da rede atende este bairro e estas peças? Nulo enquanto não se sabe. */
export const useTemQuemAtenda = (r: Rascunho) => useConsulta(async () => (r.pecas.length && !r.pecas.some(incompleta) && r.endereco.bairro.trim() ? servidor.procura.temQuemAtenda(ondeDe(r)) : null), chaveDe(r));

/** O preço é da tabela, igual para quem quer que vá. */
export const useValor = (r: Rascunho): Valor => useMemo(() => valorComCombo(r.pecas), [r.pecas]);
export async function horarioAindaLivre(r: Rascunho, e: EscolhaFeita | null) {
  const h = r.horario!;
  return (await diasDaEscolha(r, e)).some((d) => d.data === h.data && d.janelas.some((j) => j.inicio === h.inicio));
}
export const enviarPedido = (r: Rascunho, e: EscolhaFeita | null): Promise<Pedido> => servidor.procura.enviar(r, e?.modo === 'escolhido' ? { modo: 'escolhido', parceiroId: e.parceiroId } : { modo: 'eco' });

export function juntarPeca(tipo: TipoPeca, mais: Partial<Peca> = {}) {
  const peca = { ...novaPeca(tipo, novoId()), ...mais };
  // Peça a mais pode não caber no horário que estava marcado: a etapa de horário confere de novo.
  useRascunho.getState().alterar((r) => guardarPeca(r, peca));
  return peca.id;
}
export const incompleta = (p: Peca) => faltaEscolher(p).length > 0;
const intocada = (p: Peca) => incompleta(p) && !Object.values(p.opcoes).some(Boolean) && !p.descricao.trim();
/**
 * O toque em uma peça da lista. Só existe uma peça por completar de cada vez: a que ficou sem nenhuma
 * resposta dá lugar à nova, e a que está pela metade precisa ser terminada antes.
 */
export function comecarPeca(tipo: TipoPeca): { id: string; termineAntes: boolean } {
  const { alterar, rascunho: { pecas } } = useRascunho.getState();
  const metade = pecas.find((p) => incompleta(p) && !intocada(p));
  if (metade) return { id: metade.id, termineAntes: metade.tipo !== tipo };
  const vazia = pecas.find((p) => intocada(p) && p.tipo === tipo);
  if (vazia) return { id: vazia.id, termineAntes: false };
  alterar((r) => ({ ...r, pecas: r.pecas.filter((p) => !intocada(p)) }));
  // Cadeira não tem o que escolher: outro toque é mais uma.
  const igual = !faltaEscolher(novaPeca(tipo, '')).length && pecas.find((p) => p.tipo === tipo && !p.sinais.length);
  if (igual) { alterar((r) => mudarQuantidade(r, igual.id, igual.quantidade + 1)); return { id: igual.id, termineAntes: false }; }
  return { id: juntarPeca(tipo), termineAntes: false };
}
/** Põe no pedido as peças do combo. A que já está lá fica; a que a pessoa só tinha começado é completada. */
export function juntarCombo() {
  for (const c of comboCamaSofa.pecas) {
    const { pecas } = useRascunho.getState().rascunho;
    if (pecas.some((p) => p.quantidade === 1 && comboCamaSofa.igual(p, c))) continue;
    const comecada = pecas.find((p) => p.tipo === c.tipo && faltaEscolher(p).length);
    if (comecada) useRascunho.getState().alterar((r) => guardarPeca(r, { ...comecada, quantidade: 1, opcoes: { ...c.opcoes, ...(comecada.opcoes.tecido && { tecido: comecada.opcoes.tecido }) } }));
    else juntarPeca(c.tipo, { opcoes: { ...c.opcoes } });
  }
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
