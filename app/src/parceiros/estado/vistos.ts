import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { redeDaEmpresa } from '@/estado/servidor';
import { novidadesDe } from '../dominio/novidades';
import type { MeuTrabalho } from './guardado';

type Avisos = {
  /** Nulo: a pessoa ainda não respondeu se quer. */
  ligado: boolean | null;
  /** O que a pessoa já viu na tela ou já foi avisado. */
  vistos: string[];
  /** Para onde a Eco Jato manda o aviso na hora. Só existe no aplicativo instalado. */
  endereco: string | null;
};
const vazio: Avisos = { ligado: null, vistos: [], endereco: null };
export const useAvisos = create<Avisos>()(persist(() => vazio, { name: 'ecojato.avisos.v1', storage: createJSONStorage(() => AsyncStorage) }));

/** Devolve só o que ainda não tinha aparecido, e passa a contar como visto. */
export function marcarVistos(d: MeuTrabalho) {
  const { vistos } = useAvisos.getState(), todas = novidadesDe(d);
  useAvisos.setState({ vistos: todas.map((n) => n.chave) });
  return todas.filter((n) => !vistos.includes(n.chave));
}
/** Ao sair da conta: este aparelho não recebe mais nada dela. */
export async function esquecerAvisos() {
  const { endereco } = useAvisos.getState();
  if (endereco) await redeDaEmpresa.tirarAparelho(endereco).catch(() => undefined);
  useAvisos.setState(vazio);
}
