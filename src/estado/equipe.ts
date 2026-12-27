import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { esvaziarFila, type AcaoEquipe } from '@/dominio/equipe';
import type { Pedido } from '@/dominio/tipos';
import { novoId, servidor } from './demo';

type SemBase<T> = T extends unknown ? Omit<T, 'id' | 'em'> : never;
type Loja = {
  copia: { data: string; em: string; pedidos: Pedido[] } | null;
  fila: AcaoEquipe[];
  recusadas: number;
  enviando: boolean;
  guardarCopia: (data: string, pedidos: Pedido[]) => void;
  registrar: (a: SemBase<AcaoEquipe>) => void;
  sincronizar: () => Promise<boolean>;
  limparRecusadas: () => void;
};

/** A equipe age primeiro no aparelho; o envio acontece quando há conexão. */
export const useEquipe = create<Loja>()(
  persist(
    (set, get) => ({
      copia: null,
      fila: [],
      recusadas: 0,
      enviando: false,
      guardarCopia: (data, pedidos) => set({ copia: { data, em: new Date().toISOString(), pedidos } }),
      limparRecusadas: () => set({ recusadas: 0 }),
      registrar: (a) => {
        set((s) => ({ fila: [...s.fila, { ...a, id: novoId(), em: new Date().toISOString() } as AcaoEquipe] }));
        void get().sincronizar();
      },
      sincronizar: async () => {
        if (get().enviando) return false;
        set({ enviando: true });
        const enviada = get().fila;
        const r = await esvaziarFila(enviada, async (a) => {
          const novo = await servidor.equipe.registrar(a);
          set((s) => ({
            copia: s.copia && { ...s.copia, pedidos: s.copia.pedidos.map((p) => (p.id === novo.id ? novo : p)) },
            fila: s.fila.filter((x) => x.id !== a.id),
          }));
        });
        const fora = new Set(r.recusadas.map((a) => a.id));
        set((s) => ({ enviando: false, recusadas: s.recusadas + fora.size, fila: s.fila.filter((a) => !fora.has(a.id)) }));
        const parou = r.restantes.length > 0;
        if (!parou && get().fila.length) return get().sincronizar();
        return !parou;
      },
    }),
    {
      name: 'ecojato.equipe.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ copia: s.copia, fila: s.fila, recusadas: s.recusadas }),
    },
  ),
);
