import { criarEntradaDoServidor } from '@/dados/entrada-servidor';
import { contasDeTeste } from '@/dev/contas';
import { comContasFicticias } from '@/dev/contas-ficticias';
import { criarEntradaLocal } from '@/dev/entrada-local';

/** SÓ EM DESENVOLVIMENTO. Só as contas fictícias; o código delas sai no console do navegador. */
const CHAVE = 'ecojato.dev.contas.v1';
const local = criarEntradaLocal({
  ler: async () => localStorage.getItem(CHAVE),
  guardar: async (v) => localStorage.setItem(CHAVE, v),
  agora: () => new Date(),
  novoId: () => crypto.randomUUID(),
  sortear: () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)),
  mostrar: (celular, codigo) => console.info(`Código da conta fictícia ${celular.slice(-4)}: ${codigo}`),
  // No site só entra cliente: gestão, equipe e parceiros usam o app.
  fixas: { [contasDeTeste.cliente.celular]: contasDeTeste.cliente },
});
export const entradaLocal = comContasFicticias(local, criarEntradaDoServidor(`http://${typeof location === 'undefined' ? 'localhost' : location.hostname}:8788`));
