import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { criarEntradaDoServidor } from '@/dados/entrada-servidor';
import { contasDeTeste } from './contas';
import { comContasFicticias } from './contas-ficticias';
import { criarEntradaLocal } from './entrada-local';

const CHAVE = 'ecojato.dev.contas.v1';
const local = criarEntradaLocal({
  ler: () => AsyncStorage.getItem(CHAVE), guardar: (v) => AsyncStorage.setItem(CHAVE, v), agora: () => new Date(), novoId: () => Crypto.randomUUID(),
  sortear: () => String(100000 + (Crypto.getRandomValues(new Uint32Array(1))[0] % 900000)),
  mostrar: (celular, codigo) => console.log(`\n  Código da conta fictícia ${celular.slice(-4)}: ${codigo}\n`),
  fixas: Object.fromEntries(Object.values(contasDeTeste).map((c) => [c.celular, c])),
});
/** O servidor da entrada roda no mesmo computador que serve o app. */
const computador = Platform.OS === 'web' ? location.hostname : (Constants.expoConfig?.hostUri ?? 'localhost').split(':')[0];
export const entradaLocal = comContasFicticias(local, criarEntradaDoServidor(`http://${computador}:8788`));
