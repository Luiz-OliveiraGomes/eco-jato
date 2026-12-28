import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { formatarReais } from '@/dominio/estimativa';

type Dinheiro = {
  ocultar: boolean;
  /** Resgate pedido e ainda sem resposta. Guardar a chave impede pedir duas vezes se o app fechar. */
  emCurso: Record<string, { chave: string; centavos: number }>;
};
export const useDinheiro = create<Dinheiro>()(
  persist((): Dinheiro => ({ ocultar: false, emCurso: {} }), { name: 'ecojato.dinheiro.v1', storage: createJSONStorage(() => AsyncStorage) }),
);
export const alternarValores = () => useDinheiro.setState((s) => ({ ocultar: !s.ocultar }));
export const guardarEmCurso = (parceiroId: string, x: { chave: string; centavos: number } | null) =>
  useDinheiro.setState((s) => {
    const { [parceiroId]: _antes, ...outros } = s.emCurso;
    return { emCurso: x ? { ...outros, [parceiroId]: x } : outros };
  });
/** Valor pronto para a tela, respeitando quem prefere esconder. */
export function useValor() {
  const ocultar = useDinheiro((s) => s.ocultar);
  return (centavos: number) => (ocultar ? 'R$ ••••' : centavos < 0 ? `− ${formatarReais(-centavos)}` : formatarReais(centavos));
}
