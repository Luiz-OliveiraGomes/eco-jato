import { aplicarAcao, esvaziarFila, projetar } from '@/dominio/equipe';
import { ErroApp } from '@/dominio/erro';
import { pedido } from './exemplos';

const em = '2026-12-28T12:00:00.000Z';

test('repetir a mesma ação não muda nada', () => {
  const acao = { id: 'a1', pedidoId: 'ped-1', em, tipo: 'situacao', para: 'a_caminho' } as const;
  const uma = aplicarAcao(pedido({ situacao: 'confirmado' }), acao);
  expect(uma.situacao).toBe('a_caminho');
  expect(aplicarAcao(uma, acao)).toEqual(uma);
});

test('a agenda mostra o que já foi feito sem conexão', () => {
  const fila = [
    { id: 'a1', pedidoId: 'ped-1', em, tipo: 'situacao', para: 'a_caminho' },
    { id: 'a2', pedidoId: 'ped-1', em, tipo: 'situacao', para: 'no_local' },
  ] as const;
  expect(projetar([pedido({ situacao: 'confirmado' })], [...fila])[0].situacao).toBe('no_local');
});

test('ação que não cabe mais é ignorada na projeção', () => {
  const fila = [{ id: 'a1', pedidoId: 'ped-1', em, tipo: 'situacao', para: 'a_caminho' }] as const;
  expect(projetar([pedido({ situacao: 'cancelado' })], [...fila])[0].situacao).toBe('cancelado');
});

test('marca e desmarca peça feita e guarda fotos por peça', () => {
  let p = pedido({ situacao: 'em_andamento' });
  p = aplicarAcao(p, { id: 'b1', pedidoId: 'ped-1', em, tipo: 'peca', pecaId: 'p1', feita: true });
  expect(p.execucao.pecasFeitas).toEqual(['p1']);
  p = aplicarAcao(p, { id: 'b2', pedidoId: 'ped-1', em, tipo: 'peca', pecaId: 'p1', feita: false });
  expect(p.execucao.pecasFeitas).toEqual([]);
  p = aplicarAcao(p, { id: 'b3', pedidoId: 'ped-1', em, tipo: 'foto', pecaId: 'p1', momento: 'antes', foto: { id: 'f', uri: 'x', em } });
  expect(p.execucao.fotos).toHaveLength(1);
});

describe('envio da fila', () => {
  const acao = (id: string) => ({ id, pedidoId: 'ped-1', em, tipo: 'observacao', texto: id }) as const;

  test('para na primeira falha de conexão e guarda o resto em ordem', async () => {
    const registrar = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValue(new ErroApp('SEM_CONEXAO'));
    const r = await esvaziarFila([acao('1'), acao('2'), acao('3')], registrar);
    expect(r.restantes.map((a) => a.id)).toEqual(['2', '3']);
    expect(r.recusadas).toEqual([]);
    expect(registrar).toHaveBeenCalledTimes(2);
  });

  test.each(['SEM_SESSAO', 'SEM_SERVIDOR'] as const)('com %s, nada se perde: a fila espera', async (codigo) => {
    const r = await esvaziarFila([acao('1'), acao('2')], jest.fn().mockRejectedValue(new ErroApp(codigo)));
    expect(r.restantes.map((a) => a.id)).toEqual(['1', '2']);
    expect(r.recusadas).toEqual([]);
  });

  test('ação recusada pela regra sai da fila e é mostrada, sem travar as outras', async () => {
    const registrar = jest.fn().mockRejectedValueOnce(new ErroApp('MUDANCA_NAO_PERMITIDA')).mockResolvedValue(undefined);
    const r = await esvaziarFila([acao('1'), acao('2')], registrar);
    expect(r.restantes).toEqual([]);
    expect(r.recusadas.map((a) => a.id)).toEqual(['1']);
  });
});
