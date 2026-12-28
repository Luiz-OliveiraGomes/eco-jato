import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { esvaziarFila, type AcaoEquipe } from '@/dominio/equipe';
import type { Pedido } from '@/dominio/tipos';
import { aoAtualizar, novoId, servidor } from './servidor';
import { aoLer, useSessao } from './sessao';

type SemBase<T> = T extends unknown ? Omit<T, 'id' | 'em'> : never;
type Loja = {
  /** De quem é a fila. Indefinido: veio de uma versão sem conta. */
  autor?: string;
  /** Filas de quem saiu sem conexão, esperando a mesma pessoa voltar. */
  guardadas: Record<string, AcaoEquipe[]>;
  copia: { data: string; em: string; pedidos: Pedido[] } | null;
  fila: AcaoEquipe[];
  recusadas: number;
  enviando: boolean;
  guardarCopia: (data: string, pedidos: Pedido[]) => void;
  registrar: (a: SemBase<AcaoEquipe>) => void;
  sincronizar: () => Promise<boolean>;
  limparRecusadas: () => void;
  /** Deixa na mesa só o que é de quem está usando agora. */
  assumir: () => void;
};

/** Quem está na rua age primeiro no aparelho; o envio acontece quando há conexão. */
export const criarLojaDeVisitas = (nome: string, quem: () => string, enviar: (a: AcaoEquipe) => Promise<Pedido>) => create<Loja>()(
  persist(
    (set, get) => ({
      guardadas: {},
      copia: null,
      fila: [],
      recusadas: 0,
      enviando: false,
      guardarCopia: (data, pedidos) => set({ copia: { data, em: new Date().toISOString(), pedidos } }),
      limparRecusadas: () => set({ recusadas: 0 }),
      assumir: () => {
        const { autor, fila, guardadas } = get();
        const eu = quem();
        if (autor === eu || (autor === undefined && !eu)) return;
        if (autor === undefined) return set({ autor: eu });
        const { [eu]: minha = [], ...outras } = guardadas;
        set({ autor: eu, fila: minha, copia: null, recusadas: 0, guardadas: fila.length ? { ...outras, [autor]: fila } : outras });
      },
      registrar: (a) => {
        get().assumir();
        set((s) => ({ fila: [...s.fila, { ...a, id: novoId(), em: new Date().toISOString() } as AcaoEquipe] }));
        void get().sincronizar();
      },
      sincronizar: async () => {
        if (get().enviando) return false;
        set({ enviando: true });
        await servidor.conta.abrir().catch(() => undefined);
        get().assumir();
        const autor = get().autor;
        const enviada = quem() ? get().fila : [];
        const r = await esvaziarFila(enviada, async (a) => {
          const novo = await enviar(a);
          set((s) => ({
            copia: s.copia && { ...s.copia, pedidos: s.copia.pedidos.map((p) => (p.id === novo.id ? novo : p)) },
            fila: s.fila.filter((x) => x.id !== a.id),
          }));
        });
        const fora = new Set(r.recusadas.map((a) => a.id));
        set((s) => ({ enviando: false, recusadas: s.recusadas + fora.size, fila: s.fila.filter((a) => !fora.has(a.id)) }));
        const parou = r.restantes.length > 0;
        if (!parou && enviada.length && get().autor === autor && get().fila.length) return get().sincronizar();
        return !parou && !get().fila.length;
      },
    }),
    {
      name: nome,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ autor: s.autor, guardadas: s.guardadas, copia: s.copia, fila: s.fila, recusadas: s.recusadas }),
    },
  ),
);

const daEquipe = () => { const c = useSessao.getState().conta; return c?.vinculos.equipe ? c.id : ''; };
export const useEquipe = criarLojaDeVisitas('ecojato.equipe.v1', daEquipe, (a) => servidor.equipe.registrar(a));
export type LojaDeVisitas = typeof useEquipe;

aoAtualizar.add(async ({ trocas }) => {
  await aoLer(useEquipe);
  const id = (x: string) => trocas[x] ?? x;
  useEquipe.setState((s) => ({
    fila: s.fila.map((a) => ({ ...a, pedidoId: id(a.pedidoId) })),
    copia: s.copia && { ...s.copia, pedidos: s.copia.pedidos.map((p) => ({ ...p, id: id(p.id) })) },
  }));
});
