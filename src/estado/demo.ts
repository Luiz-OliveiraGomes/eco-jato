import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { create } from 'zustand';
import { criarServidorDemo, type EstadoRede } from '@/dados/servidor-demo';
import { tabelaDeExemplo } from '@/dominio/estimativa';

/** Controles que só existem na demonstração. */
type Demo = { rede: EstadoRede; precosDeExemplo: boolean; mudar: (d: Partial<Pick<Demo, 'rede' | 'precosDeExemplo'>>) => void };
export const useDemo = create<Demo>((set) => ({ rede: 'normal', precosDeExemplo: false, mudar: (d) => set(d) }));

export const novoId = () => Crypto.randomUUID();
export const useTabela = () => (useDemo((s) => s.precosDeExemplo) ? tabelaDeExemplo : null);

const CHAVE = 'ecojato.demo.v1';
/** Único ponto de troca: o servidor real entra aqui, com o mesmo contrato. */
export const servidor = criarServidorDemo({
  ler: () => AsyncStorage.getItem(CHAVE),
  guardar: (v) => AsyncStorage.setItem(CHAVE, v),
  agora: () => new Date(),
  novoId,
  rede: () => useDemo.getState().rede,
  espera: 450,
  semear: true,
});

export function apagarArquivos(uris: string[]) {
  for (const uri of uris) {
    try {
      const f = new File(uri);
      if (f.exists) f.delete();
    } catch {
      // O sistema já pode ter limpado a cópia temporária.
    }
  }
}
