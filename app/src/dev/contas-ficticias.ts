import type { ProvedorDeEntrada } from '@/dados/entrada';

/** SÓ EM DESENVOLVIMENTO: os números fictícios (84 90000-00xx) não recebem SMS e ficam na entrada local. Qualquer outro usa o servidor. */
export function comContasFicticias(local: ProvedorDeEntrada, real: ProvedorDeEntrada): ProvedorDeEntrada {
  let atual = real;
  return {
    pedirCodigo: (celular) => (atual = /^849000000\d\d$/.test(celular) ? local : real).pedirCodigo(celular),
    confirmar: (id, codigo) => atual.confirmar(id, codigo),
    criarConta: (id, nome) => atual.criarConta(id, nome),
    pedirExclusao: (id) => atual.pedirExclusao(id),
    sair: async () => { await real.sair?.(); },
    redes: real.redes && { ...real.redes, eu: () => { atual = real; return real.redes!.eu(); }, trocar: (b, v) => { atual = real; return real.redes!.trocar(b, v); } },
  };
}
