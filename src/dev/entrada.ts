import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { contasDeTeste } from './contas';
import { criarEntradaLocal } from './entrada-local';

const CHAVE = 'ecojato.dev.contas.v1';
export const entradaLocal = criarEntradaLocal({
  ler: () => AsyncStorage.getItem(CHAVE), guardar: (v) => AsyncStorage.setItem(CHAVE, v), agora: () => new Date(), novoId: () => Crypto.randomUUID(),
  sortear: () => String(100000 + (Crypto.getRandomValues(new Uint32Array(1))[0] % 900000)),
  mostrar: (celular, codigo) => console.log(`\n  Código de entrada para o final ${celular.slice(-4)}: ${codigo}\n`),
  fixas: Object.fromEntries(Object.values(contasDeTeste).map((c) => [c.celular, c])),
});
