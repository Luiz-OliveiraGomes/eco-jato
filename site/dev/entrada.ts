import { contasDeTeste } from '@/dev/contas';
import { criarEntradaLocal } from '@/dev/entrada-local';

/** SÓ EM DESENVOLVIMENTO. O código aparece em /dev/codigo, fora do site publicado. */
export const CODIGO = 'ecojato.dev.codigo';
const CHAVE = 'ecojato.dev.contas.v1';
export const entradaLocal = criarEntradaLocal({
  ler: async () => localStorage.getItem(CHAVE),
  guardar: async (v) => localStorage.setItem(CHAVE, v),
  agora: () => new Date(),
  novoId: () => crypto.randomUUID(),
  sortear: () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)),
  mostrar: (celular, codigo) => localStorage.setItem(CODIGO, JSON.stringify({ final: celular.slice(-4), codigo })),
  // No site só entra cliente: gestão, equipe e parceiros usam o app.
  fixas: { [contasDeTeste.cliente.celular]: contasDeTeste.cliente },
});
