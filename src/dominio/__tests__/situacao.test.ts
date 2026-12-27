import { mudarSituacao, passosDoPedido, podeMudar, podeRemarcar, situacoes } from '@/dominio/situacao';
import { pedido } from './exemplos';

const em = '2026-12-28T12:00:00.000Z';

test('segue o caminho completo, cada passo com quem pode dar', () => {
  let p = pedido();
  p = mudarSituacao(p, 'em_analise', 'gestao', em);
  p = mudarSituacao({ ...p, valor: { tipo: 'definido', centavos: 100, origem: 'gestao' } }, 'orcamento_enviado', 'gestao', em);
  p = mudarSituacao(p, 'confirmado', 'cliente', em);
  p = mudarSituacao(p, 'a_caminho', 'equipe', em);
  p = mudarSituacao(p, 'no_local', 'equipe', em);
  p = mudarSituacao(p, 'em_andamento', 'equipe', em);
  p = mudarSituacao({ ...p, execucao: { ...p.execucao, pecasFeitas: ['p1', 'p2'] } }, 'concluido', 'equipe', em);
  expect(p.situacao).toBe('concluido');
  expect(p.historico).toHaveLength(8);
});

test('cliente não confirma sozinho e equipe não mexe em orçamento', () => {
  expect(podeMudar('enviado', 'confirmado', 'cliente')).toBe(false);
  expect(podeMudar('em_analise', 'orcamento_enviado', 'equipe')).toBe(false);
  expect(() => mudarSituacao(pedido(), 'confirmado', 'cliente', em)).toThrow(
    expect.objectContaining({ codigo: 'MUDANCA_NAO_PERMITIDA' }),
  );
});

test('nenhum papel sai de um estado final', () => {
  for (const final of ['concluido', 'cancelado', 'nao_realizado'] as const)
    for (const para of situacoes)
      for (const papel of ['cliente', 'gestao', 'equipe'] as const) expect(podeMudar(final, para, papel)).toBe(false);
});

test('orçamento só sai com valor definido', () => {
  expect(() => mudarSituacao(pedido({ situacao: 'em_analise' }), 'orcamento_enviado', 'gestao', em)).toThrow(
    expect.objectContaining({ codigo: 'VALOR_PENDENTE' }),
  );
});

test('não conclui com peça por fazer', () => {
  const p = pedido({ situacao: 'em_andamento', execucao: { pecasFeitas: ['p1'], fotos: [], observacao: '' } });
  expect(() => mudarSituacao(p, 'concluido', 'equipe', em)).toThrow(expect.objectContaining({ codigo: 'PECA_PENDENTE' }));
});

test('cliente remarca antes da equipe sair, nunca depois', () => {
  expect(podeRemarcar('enviado')).toBe(true);
  expect(podeRemarcar('confirmado')).toBe(true);
  expect(podeRemarcar('a_caminho')).toBe(false);
  expect(podeRemarcar('concluido')).toBe(false);
});

test('os passos mostram o que já passou e onde está', () => {
  const passos = passosDoPedido('confirmado');
  expect(passos.map((p) => p.estado)).toEqual(['feito', 'feito', 'atual', 'depois', 'depois']);
});
