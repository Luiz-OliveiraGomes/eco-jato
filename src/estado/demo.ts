import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { create } from 'zustand';
import { criarServidorDemo, type EstadoRede, type Servidor } from '@/dados/servidor-demo';
import { tabelaDeExemplo } from '@/dominio/estimativa';

/** Controles que só existem na demonstração. */
type Demo = { rede: EstadoRede; precosDeExemplo: boolean; mudar: (d: Partial<Pick<Demo, 'rede' | 'precosDeExemplo'>>) => void };
export const useDemo = create<Demo>((set) => ({ rede: 'normal', precosDeExemplo: false, mudar: (d) => set(d) }));

export const novoId = () => Crypto.randomUUID();
export const useTabela = () => (useDemo((s) => s.precosDeExemplo) ? tabelaDeExemplo : null);

const CHAVE = 'ecojato.demo.v1';
const atual = criarServidorDemo({
  ler: () => AsyncStorage.getItem(CHAVE),
  guardar: (v) => AsyncStorage.setItem(CHAVE, v),
  agora: () => new Date(),
  novoId,
  rede: () => useDemo.getState().rede,
  espera: 450,
  semear: true,
});

type Mundo = Omit<Servidor, 'interno'>;
let outroMundo: () => Promise<Mundo | null> = async () => null;
/** A demonstração de parceiros usa outro banco. Sem ela, nada muda aqui. */
export const definirOutroMundo = (f: typeof outroMundo) => void (outroMundo = f);

/** Funções fixas que decidem o destino na hora da chamada. */
function delegar<P extends keyof Mundo>(parte: P): Mundo[P] {
  type Funcao = (...a: unknown[]) => Promise<unknown>;
  const nomes = Object.keys(atual[parte]);
  return Object.fromEntries(
    nomes.map((nome) => [nome, async (...a: unknown[]) => ((((await outroMundo()) ?? atual)[parte] as Record<string, Funcao>)[nome](...a))]),
  ) as Mundo[P];
}
/** Único ponto de troca: o servidor real entra aqui, com o mesmo contrato. */
export const servidor: Mundo = { cliente: delegar('cliente'), gestao: delegar('gestao'), equipe: delegar('equipe'), demo: delegar('demo') };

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
