import { descartarFotosVencidas } from '@/dominio/fotos';
import { orientar } from '@/dominio/sos';
import { pedido, sofa } from './exemplos';

const foto = { id: 'f1', uri: 'file:///f1.jpg', em: '2026-12-27T00:00:00.000Z' };

test('fotos vencidas saem do pedido e são listadas para apagar do aparelho', () => {
  const p = pedido({
    pecas: [sofa({ fotos: [foto] })],
    execucao: { pecasFeitas: [], observacao: '', fotos: [{ pecaId: 'p1', momento: 'antes', foto: { ...foto, uri: 'file:///f2.jpg' } }] },
    fotosVencemEm: '2027-01-26',
  });
  expect(descartarFotosVencidas([p], '2027-01-26').apagar).toEqual([]);
  const r = descartarFotosVencidas([p], '2027-01-27');
  expect(r.apagar).toEqual(['file:///f1.jpg', 'file:///f2.jpg']);
  expect(r.pedidos[0].pecas[0].fotos).toEqual([]);
  expect(r.pedidos[0].execucao.fotos).toEqual([]);
});

test('nenhuma orientação manda usar produto químico ou água quente', () => {
  for (const causa of ['bebida', 'gordura', 'urina', 'tinta', 'nao_sei'] as const)
    for (const tecido of ['tecido', 'couro', 'nao_sei'] as const)
      for (const tempo of ['agora', 'hoje', 'antiga'] as const) {
        const o = orientar({ causa, tecido, tempo });
        expect(o.faca.join(' ')).not.toMatch(/sanitária|álcool|quente|vinagre|sabão|detergente/i);
        expect(o.evite.length).toBeGreaterThan(0);
        expect(o.revisada).toBe(false);
      }
});

test('mancha antiga vai direto para avaliação', () => {
  expect(orientar({ causa: 'bebida', tecido: 'tecido', tempo: 'antiga' }).caminho).toBe('avaliacao');
  expect(orientar({ causa: 'bebida', tecido: 'tecido', tempo: 'agora' }).caminho).toBe('agora');
});
