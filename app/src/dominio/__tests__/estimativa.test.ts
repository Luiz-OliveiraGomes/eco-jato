import { duracaoMinutos, estimar, formatarReais, lerReais } from '@/dominio/estimativa';
import { poltrona, sofa } from './exemplos';

const tabela = { origem: 'exemplo' as const, precos: { 'sofa:3:retratil': 20000, 'poltrona:fixa': 5000 } };

test('sem tabela aprovada o valor é sob consulta', () => {
  expect(estimar([sofa()], null)).toEqual({ tipo: 'sob_consulta' });
});

test('com tabela soma em centavos e respeita a quantidade', () => {
  expect(estimar([sofa(), poltrona({ quantidade: 2 })], tabela)).toEqual({
    tipo: 'definido', centavos: 30000, origem: 'exemplo',
  });
});

test('uma única peça fora da tabela deixa tudo sob consulta, sem total parcial', () => {
  expect(estimar([sofa(), poltrona({ opcoes: { modelo: 'reclinavel', tecido: 'couro' } })], tabela)).toEqual({
    tipo: 'sob_consulta',
  });
});

test('mancha ou dano pede avaliação humana, nunca valor automático', () => {
  expect(estimar([sofa({ sinais: ['mancha'] })], tabela)).toEqual({ tipo: 'sob_consulta' });
});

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
