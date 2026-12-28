import { consultarCep, formatarCep, soNumeros } from '@/dominio/area';

test('CEP incompleto não vira resposta', () => {
  expect(consultarCep('5900')).toEqual({ estado: 'incompleto' });
});
test('Natal está na área do piloto', () => {
  expect(consultarCep('59000-000')).toEqual({ estado: 'atende', cidade: 'Natal' });
});
test('cidade vizinha fica para confirmar', () => {
  expect(consultarCep('59140000')).toEqual({ estado: 'confirmar' });
});
test('outro estado fica fora', () => {
  expect(consultarCep('01001000')).toEqual({ estado: 'fora' });
});
test('formata enquanto digita', () => {
  expect(formatarCep('59000')).toBe('59000');
  expect(formatarCep('590001')).toBe('59000-1');
  expect(soNumeros('59.000-000x9', 8)).toBe('59000000');
});
