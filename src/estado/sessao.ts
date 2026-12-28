import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { VISITANTE } from '@/dados/servidor-demo';
import type { ContaConfirmada, Vinculos } from '@/dados/entrada';

export type Conta = ContaConfirmada & { nome: string; exclusaoPedida?: boolean };

/** Quem está usando o app. Sem conta, é visitante. O servidor de verdade é que decide o que cada um pode. */
export const useSessao = create<{ conta: Conta | null; lida: boolean }>()(
  persist((): { conta: Conta | null; lida: boolean } => ({ conta: null, lida: false }), {
    name: 'ecojato.sessao.v1', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ conta: s.conta }),
    onRehydrateStorage: () => () => useSessao.setState({ lida: true }),
  }),
);

const semVinculo: Vinculos = { gestao: false, equipe: false, parceiroId: null };
export const vinculosAtuais = () => useSessao.getState().conta?.vinculos ?? semVinculo;
export const useVinculos = () => useSessao((s) => s.conta?.vinculos) ?? semVinculo;
export const clienteAtual = () => useSessao.getState().conta?.id ?? VISITANTE;
/** Cadastro de prestador desta conta. Vazio quando não há. */
export const parceiroAtual = () => vinculosAtuais().parceiroId ?? '';
export const useParceiroAtual = () => useVinculos().parceiroId ?? '';

export const aoLer = (loja: { persist: { hasHydrated(): boolean; onFinishHydration(f: () => void): unknown } }) =>
  new Promise<void>((pronto) => {
    if (loja.persist.hasHydrated()) pronto();
    else loja.persist.onFinishHydration(() => pronto());
  });
