import { duracaoMinutos, formatarReais, lerReais } from '@/dominio/estimativa';
import { poltrona, sofa } from './exemplos';

test('a duração cresce com a quantidade', () => {
  expect(duracaoMinutos([sofa(), poltrona()])).toBe(120);
  expect(duracaoMinutos([sofa(), poltrona({ quantidade: 2 })])).toBe(150);
});

test('formata e lê valores em reais sem perder centavos', () => {
  expect(formatarReais(123456)).toBe('R$ 1.234,56');
  expect(formatarReais(5)).toBe('R$ 0,05');
  expect(lerReais('1.234,56')).toBe(123456);
  expect(lerReais('180')).toBe(18000);
  expect(lerReais('19,9')).toBe(1990);
  expect(lerReais('')).toBeNull();
  expect(lerReais('0')).toBeNull();
});
