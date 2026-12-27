import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Pedido, TipoPeca } from '@/dominio/tipos';
import { definirOutroMundo, novoId, useDemo } from '@/estado/demo';
import { criarLojaDeVisitas, useEquipe } from '@/estado/equipe';
import { criarMundoParceiros } from '../dados/servidor-parceiros';
import { useGuardado } from './guardado';
import { semFiltros, type Filtros } from '../dominio/busca';

/** Guarda o suficiente para mostrar quem foi escolhido sem consultar de novo. */
export type EscolhaFeita = { modo: 'eco' } | { modo: 'escolhido'; parceiroId: string; nome: string; cor: number; fator: number; especialidades: TipoPeca[]; x: number; y: number; alcanceKm: number };
type Opcao = {
  ligado: boolean;
  /** Parceiro que a demonstração está representando. */
  eu: string;
  escolha: EscolhaFeita | null;
  escolher: (e: EscolhaFeita | null) => void;
};
export const useParceiros = create<Opcao>()(
  persist(
    (set) => ({ ligado: false, eu: 'lia', escolha: null, escolher: (escolha) => set({ escolha }) }),
    {
      name: 'ecojato.parceiros.opcao.v1', storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ ligado: s.ligado, eu: s.eu, escolha: s.escolha }),
    },
  ),
);
/** Filtros valem para mapa e lista e somem ao fechar o app. */
type Busca = { filtros: Filtros; bairro: { nome: string; cidade: string } | null; filtrar: (f: Partial<Filtros>) => void };
export const useBusca = create<Busca>((set) => ({
  filtros: semFiltros, bairro: null, filtrar: (f) => set((s) => ({ filtros: { ...s.filtros, ...f } })),
}));

const CHAVE = 'ecojato.parceiros.v1';
/** Banco separado: desligar a opção devolve o app atual com os dados de antes. */
export const parceiros = criarMundoParceiros({
  ler: () => AsyncStorage.getItem(CHAVE), guardar: (v) => AsyncStorage.setItem(CHAVE, v),
  agora: () => new Date(), novoId, rede: () => useDemo.getState().rede, espera: 450,
});

const lida = new Promise<void>((pronto) => {
  if (useParceiros.persist.hasHydrated()) pronto();
  else useParceiros.persist.onFinishHydration(() => pronto());
});
definirOutroMundo(async () => {
  await lida;
  return useParceiros.getState().ligado ? parceiros : null;
});

export const useVisitas = criarLojaDeVisitas('ecojato.parceiros.visitas.v1', (a) => parceiros.parceiro.registrar(useParceiros.getState().eu, a));
export const visitasConfirmadas = async (): Promise<Pedido[]> =>
  (await parceiros.parceiro.servicos(useParceiros.getState().eu)).filter((s) => s.atribuicao.vez !== 'gestao_confirmar' && s.atribuicao.vez !== 'cliente_aprovar').map((s) => s.pedido);

const semPendencia = async (loja: typeof useEquipe) => !loja.getState().fila.length || loja.getState().sincronizar();

/** Falso quando há registro ainda não enviado: trocar agora o perderia. */
export async function ligarParceiros(ligado: boolean): Promise<boolean> {
  if (!(await semPendencia(useEquipe)) || !(await semPendencia(useVisitas))) return false;
  useEquipe.setState({ copia: null, recusadas: 0 });
  useVisitas.setState({ copia: null, recusadas: 0 });
  useGuardado.setState({ dados: null });
  useParceiros.setState({ ligado });
  return true;
}
export async function verComo(eu: string): Promise<boolean> {
  if (eu === useParceiros.getState().eu) return true;
  if (!(await semPendencia(useVisitas))) return false;
  useVisitas.setState({ copia: null, recusadas: 0 });
  useGuardado.setState({ dados: null });
  useParceiros.setState({ eu });
  return true;
}
export function limparParceiros() {
  useVisitas.setState({ copia: null, fila: [], recusadas: 0 });
  useGuardado.setState({ dados: null });
  useParceiros.setState({ eu: 'lia', escolha: null });
  useBusca.setState({ filtros: semFiltros, bairro: null });
}
