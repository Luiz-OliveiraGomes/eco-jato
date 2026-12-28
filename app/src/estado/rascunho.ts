import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { rascunhoVazio } from '@/dominio/rascunho';
import type { Peca, Rascunho } from '@/dominio/tipos';
import { apagarArquivos, novoId } from './servidor';

type Loja = {
  rascunho: Rascunho;
  /** Peça que está sendo montada, antes de entrar na lista. */
  emEdicao: Peca | null;
  alterar: (f: (r: Rascunho) => Rascunho) => void;
  editar: (p: Peca | null) => void;
  /** Depois do envio aceito: chave nova, contato mantido. */
  concluir: () => void;
  descartar: () => void;
};

export const useRascunho = create<Loja>()(
  persist(
    (set, get) => ({
      rascunho: rascunhoVazio(novoId()),
      emEdicao: null,
      alterar: (f) => set((s) => ({ rascunho: f(s.rascunho) })),
      editar: (emEdicao) => set({ emEdicao }),
      concluir: () =>
        set((s) => ({ rascunho: { ...rascunhoVazio(novoId()), contato: s.rascunho.contato, endereco: s.rascunho.endereco } })),
      descartar: () => {
        apagarArquivos(get().rascunho.pecas.flatMap((p) => p.fotos.map((f) => f.uri)));
        get().concluir();
      },
    }),
    { name: 'ecojato.rascunho.v1', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ rascunho: s.rascunho }) },
  ),
);
