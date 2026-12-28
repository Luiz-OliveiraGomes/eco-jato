import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Pedido, TipoPeca } from '@/dominio/tipos';
import { criarLojaDeVisitas } from '@/estado/equipe';
import { aoAtualizar, servidor } from '@/estado/servidor';
import { aoLer, parceiroAtual } from '@/estado/sessao';
import { semFiltros, type Filtros } from '../dominio/busca';

/** Guarda o suficiente para mostrar quem foi escolhido sem consultar de novo. */
export type EscolhaFeita = { modo: 'eco' } | { modo: 'escolhido'; parceiroId: string; nome: string; cor: number; fator: number; especialidades: TipoPeca[]; x: number; y: number; alcanceKm: number };
type Opcao = { escolha: EscolhaFeita | null; escolher: (e: EscolhaFeita | null) => void };
export const useParceiros = create<Opcao>()(
  persist((set) => ({ escolha: null, escolher: (escolha) => set({ escolha }) }), {
    name: 'ecojato.escolha.v1', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ escolha: s.escolha }),
  }),
);
/** Filtros valem para mapa e lista e somem ao fechar o app. */
type Busca = { filtros: Filtros; bairro: { nome: string; cidade: string } | null; filtrar: (f: Partial<Filtros>) => void };
export const useBusca = create<Busca>((set) => ({
  filtros: semFiltros, bairro: null, filtrar: (f) => set((s) => ({ filtros: { ...s.filtros, ...f } })),
}));

export const parceiros = servidor;
export const useVisitas = criarLojaDeVisitas('ecojato.parceiros.visitas.v1', parceiroAtual, (a) => servidor.parceiro.registrar(parceiroAtual(), a));
export const visitasConfirmadas = async (): Promise<Pedido[]> =>
  (await servidor.parceiro.servicos(parceiroAtual())).filter((s) => s.atribuicao.vez !== 'gestao_confirmar' && s.atribuicao.vez !== 'cliente_aprovar').map((s) => s.pedido);

aoAtualizar.add(async ({ escolha, eraParceiro }) => {
  await Promise.all([aoLer(useParceiros), aoLer(useVisitas)]);
  if (!useParceiros.getState().escolha && escolha) useParceiros.setState({ escolha: escolha as EscolhaFeita });
  // A fila continua de quem a escreveu; só essa pessoa, ao entrar, volta a enviá-la.
  const v = useVisitas.getState();
  if (v.autor === undefined && v.fila.length && eraParceiro) useVisitas.setState({ autor: eraParceiro });
});
