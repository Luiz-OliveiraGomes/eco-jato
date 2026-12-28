import { descreverPeca, faltaEscolher, novaPeca, resumirPecas } from '@/dominio/catalogo';
import { poltrona, sofa } from './exemplos';

test('descreve a peça como a pessoa falaria', () => {
  expect(descreverPeca(sofa())).toBe('Sofá retrátil, 2 lugares, 2,20 m');
  expect(descreverPeca(poltrona())).toBe('Poltrona fixa');
});

test('peça nova começa sem escolhas e aponta o que falta', () => {
  const nova = novaPeca('sofa', 'x');
  expect(nova.quantidade).toBe(1);
  expect(faltaEscolher(nova)).toEqual(['modelo', 'lugares', 'tecido']);
  expect(faltaEscolher(sofa())).toEqual([]);
});

test('"não sei" vale como resposta para o tecido', () => {
  expect(faltaEscolher(sofa({ opcoes: { lugares: '2', modelo: 'fixo', tecido: 'nao_sei' } }))).toEqual([]);
});

test('peça do tipo outro exige descrição', () => {
  expect(faltaEscolher(novaPeca('outro', 'x'))).toEqual(['descricao']);
  expect(faltaEscolher({ ...novaPeca('outro', 'x'), descricao: '  ' })).toEqual(['descricao']);
  expect(faltaEscolher({ ...novaPeca('outro', 'x'), descricao: 'Puff' })).toEqual([]);
});

test('resume a lista contando as quantidades', () => {
  expect(resumirPecas([sofa(), poltrona({ quantidade: 2 })])).toBe('1 sofá, 2 poltronas');
});

test('um conjunto de bancos fica no singular', () => {
  expect(resumirPecas([novaPeca('banco', 'x')])).toBe('1 conjunto de bancos');
});
