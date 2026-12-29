import { esconderPix, lerChavePix } from '../pix';

test('a chave vira o que o banco espera, ou nada', () => {
  expect(lerChavePix('cpf', '529.982.247-25')).toBe('52998224725');
  expect(lerChavePix('cpf', '529.982.247-26')).toBeNull();
  expect(lerChavePix('cnpj', '11.222.333/0001-81')).toBe('11222333000181');
  expect(lerChavePix('cnpj', '11.222.333/0001-82')).toBeNull();
  for (const c of ['(84) 90000-0001', '+55 84 90000-0001']) expect(lerChavePix('celular', c)).toBe('+5584900000001');
  expect(lerChavePix('celular', '3222-1000')).toBeNull();
  expect(lerChavePix('email', ' Lia@Email.com ')).toBe('lia@email.com');
  expect(lerChavePix('email', 'lia@')).toBeNull();
  expect(lerChavePix('aleatoria', '123E4567-e89b-12d3-a456-426614174000')).toBe('123e4567-e89b-12d3-a456-426614174000');
  expect(lerChavePix('aleatoria', '52998224725')).toBeNull();
});
test('escondida, ainda dá para reconhecer', () => {
  expect(esconderPix('cpf', '52998224725')).toBe('•••4725');
  expect(esconderPix('email', 'maresia@email.com')).toBe('ma***@email.com');
});
