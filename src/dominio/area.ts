import type { Endereco } from './tipos';

export const soNumeros = (t: string, max = 99) => t.replace(/\D/g, '').slice(0, max);
export const formatarCep = (t: string) => {
  const n = soNumeros(t, 8);
  return n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n;
};
export const formatarCelular = (t: string) => {
  const n = soNumeros(t, 11);
  if (n.length < 3) return n;
  const corte = n.length > 10 ? 7 : 6;
  return `(${n.slice(0, 2)}) ${n.slice(2, corte)}${n.length > corte ? `-${n.slice(corte)}` : ''}`;
};

export type RespostaCep =
  | { estado: 'incompleto' }
  | { estado: 'atende'; cidade: string }
  | { estado: 'confirmar' }
  | { estado: 'fora' };

/**
 * Faixas postais de Natal e do Rio Grande do Norte.
 * A área realmente atendida ainda depende da lista de bairros da empresa.
 */
export function consultarCep(cep: string): RespostaCep {
  const n = soNumeros(cep, 8);
  if (n.length < 8) return { estado: 'incompleto' };
  const prefixo = Number(n.slice(0, 5));
  if (prefixo >= 59000 && prefixo <= 59139) return { estado: 'atende', cidade: 'Natal' };
  if (prefixo >= 59140 && prefixo <= 59999) return { estado: 'confirmar' };
  return { estado: 'fora' };
}

/** CEP novo é endereço novo: rua e número do CEP anterior não podem ficar para trás. */
export function trocarCep(e: Endereco, texto: string): Endereco {
  const cep = soNumeros(texto, 8);
  if (cep === e.cep) return e;
  const area = consultarCep(cep);
  return { cep, rua: '', numero: '', complemento: '', bairro: '', cidade: area.estado === 'atende' ? area.cidade : '' };
}
