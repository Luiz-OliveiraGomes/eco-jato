import { juntarBancos } from '@/dados/migracao';
import { pecaDemo, pedidoDemo, semente } from '@/dados/semente';
import type { Banco } from '@/dados/servidor-demo';
import type { Pedido } from '@/dominio/tipos';

const quando = new Date(2026, 11, 28, 9, 0);
const horario = { data: '2026-12-29', inicio: 480, fim: 540 };
const meu = (id: string, numero: string, em = quando): Pedido =>
  ({ ...pedidoDemo(em, 1006, 'cliente-demo', 'Pessoa', [pecaDemo('p', 'sofa', { lugares: '3', modelo: 'fixo', tecido: 'tecido' }, { movelId: 'meu-movel' })], horario, 'confirmado'), id, numero });
const antigo = (): Banco => {
  const b = semente(quando);
  return { ...b, proximo: 1008, pedidos: [...b.pedidos, meu('uuid-1', 'ECO-1006'), meu('uuid-2', 'ECO-1007')], moveis: [...b.moveis, { id: 'meu-movel', clienteId: 'cliente-demo', apelido: 'Sofá azul', tipo: 'sofa', opcoes: {} }] };
};
const novo = (): Banco => { const b = semente(new Date(2026, 11, 28, 10, 0)); return { ...b, proximo: 1020, pedidos: [...b.pedidos, meu('outro-uuid', 'ECO-1006')] }; };

test('traz os pedidos do histórico antigo e mantém os que já existiam', () => {
  const { banco } = juntarBancos(novo(), antigo());
  const ids = banco.pedidos.map((p) => p.id);
  expect(ids).toEqual(expect.arrayContaining(['uuid-1', 'uuid-2', 'outro-uuid']));
  expect(banco.pedidos.filter((p) => p.numero === 'ECO-1006')).toHaveLength(2);
  expect(banco.moveis.find((m) => m.id === 'meu-movel')?.apelido).toBe('Sofá azul');
  expect(banco.proximo).toBe(1020);
});

test('repetir a atualização não duplica nada', () => {
  const uma = juntarBancos(novo(), antigo()).banco;
  const duas = juntarBancos(uma, antigo()).banco;
  expect(duas).toEqual(uma);
});

test('visita que andou só no histórico antigo não volta para trás', () => {
  const a = antigo();
  a.pedidos = a.pedidos.map((p) => (p.id === 'demo-1002' ? { ...p, situacao: 'concluido', acoesAplicadas: ['x'] } : p));
  const { banco, trocas } = juntarBancos(novo(), a);
  expect(banco.pedidos.filter((p) => p.id === 'demo-1002')).toMatchObject([{ situacao: 'concluido' }]);
  expect(trocas).toEqual({});
});

test('mesmo identificador com andamento nos dois lados vira dois registros e a fila sabe o novo', () => {
  const andou = (b: Banco, acao: string) => ({ ...b, pedidos: b.pedidos.map((p) => (p.id === 'demo-1002' ? { ...p, acoesAplicadas: [acao] } : p)) });
  const { banco, trocas } = juntarBancos(andou(novo(), 'novo'), andou(antigo(), 'antigo'));
  expect(trocas['demo-1002']).toBeTruthy();
  expect(banco.pedidos.find((p) => p.id === 'demo-1002')!.acoesAplicadas).toEqual(['novo']);
  expect(banco.pedidos.find((p) => p.id === trocas['demo-1002'])!.acoesAplicadas).toEqual(['antigo']);
});

test('sem histórico antigo nada muda', () => {
  const b = novo();
  expect(juntarBancos(b, null)).toEqual({ banco: b, trocas: {} });
});
