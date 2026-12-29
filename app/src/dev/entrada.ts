import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { criarEntradaDoServidor } from '@/dados/entrada-servidor';
import { contasDeTeste } from './contas';
import { comContasFicticias } from './contas-ficticias';
import { servidorLocal } from './endereco';
import { criarEntradaLocal } from './entrada-local';

const CHAVE = 'ecojato.dev.contas.v1';
const local = criarEntradaLocal({
  ler: () => AsyncStorage.getItem(CHAVE), guardar: (v) => AsyncStorage.setItem(CHAVE, v), agora: () => new Date(), novoId: () => Crypto.randomUUID(),
  sortear: () => String(100000 + (Crypto.getRandomValues(new Uint32Array(1))[0] % 900000)),
  mostrar: (celular, codigo) => console.log(`\n  Código da conta fictícia ${celular.slice(-4)}: ${codigo}\n`),
  fixas: Object.fromEntries(Object.values(contasDeTeste).map((c) => [c.celular, c])),
});
/** O parceiro de exemplo só existe neste aparelho, então a conta dele também. */
export const entradaLocal = comContasFicticias(local, criarEntradaDoServidor(servidorLocal), (c) => c === contasDeTeste.parceiro.celular);
