import { soNumeros } from '@/dominio/area';

export type EnderecoDoCep =
  | { estado: 'achou'; rua: string; bairro: string; cidade: string }
  | { estado: 'nao_existe' }
  | { estado: 'falhou' };

const espera = 7000;

/**
 * Consulta pública e gratuita (ViaCEP). Só os oito números do CEP saem do aparelho.
 * Nunca lança erro: sem resposta, a pessoa escreve a rua e o pedido continua.
 */
export async function buscarEndereco(cep: string): Promise<EnderecoDoCep> {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), espera);
  try {
    const r = await fetch(`https://viacep.com.br/ws/${soNumeros(cep, 8)}/json/`, { signal: controle.signal });
    if (!r.ok) return { estado: 'falhou' };
    const d = (await r.json()) as Record<string, unknown>;
    if (d.erro) return { estado: 'nao_existe' };
    const { logradouro: rua, bairro, localidade: cidade } = d;
    if (typeof rua !== 'string' || typeof bairro !== 'string' || typeof cidade !== 'string') return { estado: 'falhou' };
    return { estado: 'achou', rua: rua.slice(0, 120), bairro: bairro.slice(0, 60), cidade: cidade.slice(0, 60) };
  } catch {
    return { estado: 'falhou' };
  } finally {
    clearTimeout(relogio);
  }
}
