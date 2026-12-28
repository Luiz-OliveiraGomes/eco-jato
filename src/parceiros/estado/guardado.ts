import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MundoParceiros } from '../dados/servidor-parceiros';

export type MeuTrabalho = Awaited<ReturnType<MundoParceiros['parceiro']['inicio']>>;
type Guardado = { dados: MeuTrabalho | null; em: string | null };
/** Última agenda vista, para abrir na rua sem internet. Some ao sair da conta. */
export const useGuardado = create<Guardado>()(
  persist((): Guardado => ({ dados: null, em: null }), { name: 'ecojato.parceiros.trabalho.v2', storage: createJSONStorage(() => AsyncStorage) }),
);
