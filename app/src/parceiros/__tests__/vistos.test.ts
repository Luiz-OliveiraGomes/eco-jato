import { redeDaEmpresa } from '@/estado/servidor';
import type { MeuTrabalho } from '../estado/guardado';
import { esquecerAvisos, marcarVistos, useAvisos } from '../estado/vistos';

jest.mock('@/estado/servidor', () => ({ redeDaEmpresa: { tirarAparelho: jest.fn(async () => undefined) } }));
const dados = (convites: string[], visitas: string[] = [], resgates: [string, string][] = []) => ({
  convites: convites.map((id) => ({ convite: { id, tipo: 'novo' }, pedido: { contato: { nome: 'Marina' } } })),
  servicos: visitas.map((id) => ({ pedido: { id }, atribuicao: { vez: 'confirmado' } })),
  carteira: { resgates: resgates.map(([id, estado]) => ({ id, estado })) },
}) as unknown as MeuTrabalho;

test('avisa cada coisa uma vez só', () => {
  expect(marcarVistos(dados(['a'])).map((n) => n.titulo)).toEqual(['Novo convite']);
  expect(marcarVistos(dados(['a']))).toEqual([]);
  const novas = marcarVistos(dados(['b'], ['p1'], [['r1', 'enviado'], ['r2', 'processando']]));
  expect(novas.map((n) => n.titulo)).toEqual(['Novo convite', 'Visita confirmada', 'Pix enviado']);
  expect(JSON.stringify(novas)).not.toContain('Marina');
});
test('ao sair, o aparelho deixa de receber', async () => {
  useAvisos.setState({ ligado: true, endereco: 'ExponentPushToken[x]' });
  await esquecerAvisos();
  expect(redeDaEmpresa.tirarAparelho).toHaveBeenCalledWith('ExponentPushToken[x]');
  expect(useAvisos.getState()).toMatchObject({ ligado: null, vistos: [], endereco: null });
});
