import { buscarEndereco } from '@/dados/cep';
import { trocarCep } from '@/dominio/area';

const responder = (corpo: unknown, ok = true) => {
  const f = jest.fn().mockResolvedValue({ ok, json: async () => corpo });
  globalThis.fetch = f as unknown as typeof fetch;
  return f;
};
const antigo = { cep: '59000000', rua: 'Rua Velha', numero: '10', complemento: 'casa', bairro: 'Bairro Velho', cidade: 'Natal' };

test('CEP de rua traz rua, bairro e cidade', async () => {
  const f = responder({ logradouro: 'Rua Inventada', bairro: 'Bairro Inventado', localidade: 'Natal', uf: 'RN' });
  expect(await buscarEndereco('59000-001')).toEqual({ estado: 'achou', rua: 'Rua Inventada', bairro: 'Bairro Inventado', cidade: 'Natal' });
  expect(f.mock.calls[0][0]).toBe('https://viacep.com.br/ws/59000001/json/');
});
test('CEP geral da cidade vem sem rua e sem bairro', async () => {
  responder({ logradouro: '', bairro: '', localidade: 'Cidade Inventada' });
  expect(await buscarEndereco('59190000')).toEqual({ estado: 'achou', rua: '', bairro: '', cidade: 'Cidade Inventada' });
});
test('CEP que não existe', async () => {
  responder({ erro: 'true' });
  expect(await buscarEndereco('59000999')).toEqual({ estado: 'nao_existe' });
});
test('sem internet ou serviço fora do ar não trava o pedido', async () => {
  globalThis.fetch = jest.fn().mockRejectedValue(new Error('rede')) as unknown as typeof fetch;
  expect(await buscarEndereco('59000001')).toEqual({ estado: 'falhou' });
  responder({}, false);
  expect(await buscarEndereco('59000001')).toEqual({ estado: 'falhou' });
});
test('resposta fora do formato conta como falha', async () => {
  responder({ logradouro: 12 });
  expect(await buscarEndereco('59000001')).toEqual({ estado: 'falhou' });
});
test('trocar o CEP apaga o endereço do CEP anterior', () => {
  expect(trocarCep(antigo, '59000001')).toEqual({ cep: '59000001', rua: '', numero: '', complemento: '', bairro: '', cidade: 'Natal' });
});
test('mesmo CEP mantém o que já foi escrito', () => {
  expect(trocarCep(antigo, '59000-000')).toEqual(antigo);
});
