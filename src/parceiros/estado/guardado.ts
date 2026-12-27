import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { criarMundoParceiros } from '../dados/servidor-parceiros';

export type MeuTrabalho = Awaited<ReturnType<ReturnType<typeof criarMundoParceiros>['parceiro']['inicio']>>;
/** Última agenda vista, para abrir na rua sem internet. Some ao trocar de pessoa ou recomeçar. */
export const useGuardado = create<{ dados: MeuTrabalho | null }>()(
  persist((): { dados: MeuTrabalho | null } => ({ dados: null }), { name: 'ecojato.parceiros.trabalho.v1', storage: createJSONStorage(() => AsyncStorage) }),
);
