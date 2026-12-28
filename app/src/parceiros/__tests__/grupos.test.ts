import { agrupar } from '../dominio/grupos';

const pontos = [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 10, y: 0 }, { id: 'c', x: 200, y: 0 }];
test('vizinhos viram um grupo e ninguém some', () => {
  const g = agrupar(pontos, 40, null);
  expect(g.map((x) => x.ids)).toEqual([['a', 'b'], ['c']]);
  expect(g[0].x).toBe(5);
});
test('quem foi escolhido sai do grupo', () => {
  expect(agrupar(pontos, 40, 'a').map((x) => x.ids)).toEqual([['a'], ['b'], ['c']]);
  expect(agrupar(pontos, 40, 'b').map((x) => x.ids)).toEqual([['a'], ['b'], ['c']]);
});
