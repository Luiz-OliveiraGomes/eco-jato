import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { rascunhoVazio } from '@/dominio/rascunho';
import type { Horario, Peca, Rascunho } from '@/dominio/tipos';
import type { Parceiro } from '@/parceiros/dominio/tipos';
import { apagarFotos } from './fotos';

export type EscolhaFeita = { modo: 'eco' } | ({ modo: 'escolhido'; parceiroId: string } & Pick<Parceiro, 'nome' | 'cor' | 'fator' | 'especialidades' | 'x' | 'y' | 'alcanceKm'>);
type Loja = {
  rascunho: Rascunho;
  /** Dia e hora tocados na página inicial. Só vale se couber no pedido montado. */
  desejo: Horario | null;
  escolha: EscolhaFeita | null;
  alterar: (f: (r: Rascunho) => Rascunho) => void;
  /** Depois do envio aceito: chave nova, contato e endereço mantidos. */
  concluir: () => void;
  descartar: () => void;
};
const nova = () => (typeof crypto === 'undefined' ? '' : crypto.randomUUID());
export const useRascunho = create<Loja>()(
  persist(
    (set, get) => ({
      rascunho: rascunhoVazio(nova()), desejo: null, escolha: null,
      alterar: (f) => set((s) => ({ rascunho: f(s.rascunho) })),
      concluir: () => set((s) => ({ desejo: null, escolha: null, rascunho: { ...rascunhoVazio(nova()), contato: s.rascunho.contato, endereco: s.rascunho.endereco } })),
      descartar: () => {
        apagarFotos(get().rascunho.pecas.flatMap((p: Peca) => p.fotos.map((f) => f.uri)));
        get().concluir();
      },
    }),
    { name: 'ecojato.site.rascunho.v1', skipHydration: true, partialize: ({ rascunho, desejo, escolha }) => ({ rascunho, desejo, escolha }) },
  ),
);
