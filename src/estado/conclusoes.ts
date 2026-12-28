import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Desfecho, Papel } from '@/financeiro/conclusao';
import { useSessao } from './sessao';

export type Conclusao = { conta: string; papel: Papel; pedidoId: string; situacao: Desfecho; /** A pessoa já viu o aviso de que falta enviar. */ adiada?: boolean };
type Loja = { abertas: Conclusao[]; vistas: string[] };
const chaveDe = (c: Pick<Conclusao, 'conta' | 'pedidoId'>) => `${c.conta}/${c.pedidoId}`;

/** Folhas de conclusão ainda não vistas. Ficam guardadas se o app fechar no meio. */
export const useConclusoes = create<Loja>()(
  persist((): Loja => ({ abertas: [], vistas: [] }), { name: 'ecojato.conclusoes.v1', storage: createJSONStorage(() => AsyncStorage) }),
);
export function abrirConclusao(papel: Papel, pedidoId: string, situacao: Desfecho) {
  const conta = useSessao.getState().conta?.id;
  if (!conta) return;
  const nova: Conclusao = { conta, papel, pedidoId, situacao };
  useConclusoes.setState((s) => (s.vistas.includes(chaveDe(nova)) || s.abertas.some((x) => chaveDe(x) === chaveDe(nova)) ? s : { ...s, abertas: [...s.abertas, nova] }));
}
export const adiarConclusao = (c: Conclusao) => useConclusoes.setState((s) => ({ abertas: s.abertas.map((x) => (chaveDe(x) === chaveDe(c) ? { ...x, adiada: true } : x)) }));
export const verConclusao = (c: Conclusao) => useConclusoes.setState((s) => ({ abertas: s.abertas.filter((x) => chaveDe(x) !== chaveDe(c)), vistas: [...s.vistas, chaveDe(c)].slice(-200) }));
/** O servidor recusou a conclusão: se ela acontecer de verdade depois, a folha aparece. */
export const esquecerConclusao = (c: Conclusao) => useConclusoes.setState((s) => ({ abertas: s.abertas.filter((x) => chaveDe(x) !== chaveDe(c)) }));
