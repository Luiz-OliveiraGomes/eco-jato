import { impedimentoDoResgate, disponivelDe, emResgateDe, lancar, pedirResgate, responderResgate } from '../resgate';
import { dividir } from '../cobranca';
import { financeiroVazio } from '../tipos';

const agora = '2026-12-28T12:00:00.000Z';
function preparar() {
  const f = financeiroVazio();
  f.contas.a = { titular: 'Pessoa Teste', instituicao: 'Banco Teste', chave: '•••• 1234', verificada: true };
  f.regras = { minimo: 1000, maximo: null, tarifa: 0, tarifaPorFora: false };
  lancar(f, { origem: 'saldo', parceiroId: 'a', pedidoId: null, tipo: 'saldo', centavos: 42000, em: agora, texto: '' });
  return f;
}
const pedido = { parceiroId: 'a', chave: 'c1', centavos: 20000, id: 'r1', agora };

test('reserva 200 de 420 e repetir a mesma chave não resgata de novo', () => {
  const f = preparar();
  const r = pedirResgate(f, pedido);
  expect(pedirResgate(f, { ...pedido, id: 'r2' })).toBe(r);
  expect([disponivelDe(f, 'a'), emResgateDe(f, 'a')]).toEqual([22000, 20000]);
  expect(() => pedirResgate(f, { ...pedido, centavos: 100 })).toThrow('outro valor');
});
test('sucesso fica em 220; falha volta a 420 uma vez só', () => {
  const certo = preparar();
  pedirResgate(certo, pedido);
  responderResgate(certo, 'r1', 'enviado', agora);
  responderResgate(certo, 'r1', 'falhou', agora);
  expect(disponivelDe(certo, 'a')).toBe(22000);
  const errado = preparar();
  pedirResgate(errado, pedido);
  responderResgate(errado, 'r1', 'verificar', agora);
  expect(disponivelDe(errado, 'a')).toBe(22000);
  responderResgate(errado, 'r1', 'falhou', agora);
  responderResgate(errado, 'r1', 'falhou', agora);
  expect(disponivelDe(errado, 'a')).toBe(42000);
});
test('acima do saldo, abaixo do mínimo e sem conta não passam', () => {
  const f = preparar();
  expect(impedimentoDoResgate(42001, 42000, f.regras!)).toBe('saldo');
  expect(impedimentoDoResgate(999, 42000, f.regras!)).toBe('minimo');
  f.contas.a.verificada = false;
  expect(() => pedirResgate(f, pedido)).toThrow('conta verificada');
});
test('divisão de 300 com tarifa de 9, sobre o bruto e sobre o líquido', () => {
  expect(dividir(30000, 20, 900)).toEqual({ parceiro: 24000, ecoJato: 5100, tarifa: 900 });
  expect(dividir(30000, 20, 900, 'liquido')).toEqual({ parceiro: 23280, ecoJato: 5820, tarifa: 900 });
});
