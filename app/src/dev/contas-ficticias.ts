import type { ProvedorDeEntrada } from '@/dados/entrada';

/** SÓ EM DESENVOLVIMENTO: `soAqui` diz quem fica na entrada local. Os outros entram pelo servidor, que aceita os números fictícios com o código 123456. */
export function comContasFicticias(local: ProvedorDeEntrada, real: ProvedorDeEntrada, soAqui: (celular: string) => boolean): ProvedorDeEntrada {
  let atual = real;
  return {
    pedirCodigo: (celular) => (atual = soAqui(celular) ? local : real).pedirCodigo(celular),
    confirmar: (id, codigo) => atual.confirmar(id, codigo),
    criarConta: (id, nome) => atual.criarConta(id, nome),
    pedirExclusao: (id) => atual.pedirExclusao(id),
    sair: async () => { await real.sair?.(); },
    redes: real.redes && { ...real.redes, eu: () => { atual = real; return real.redes!.eu(); }, trocar: (b, v) => { atual = real; return real.redes!.trocar(b, v); } },
  };
}
