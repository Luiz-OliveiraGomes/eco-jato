import { criarEntradaLocal } from '../entrada-local';

function preparar() {
  const memoria = new Map<string, string>();
  const relogio = { agora: new Date(2026, 11, 28, 9, 0) };
  const enviados: string[] = [];
  let n = 0;
  const p = criarEntradaLocal({
    ler: async () => memoria.get('c') ?? null, guardar: async (v) => void memoria.set('c', v), agora: () => relogio.agora, novoId: () => `id-${++n}`,
    sortear: () => String(100000 + ++n), mostrar: (_c, codigo) => void enviados.push(codigo),
    fixas: { '84900000001': { nome: 'Gestão', vinculos: { gestao: true, equipe: false, parceiroId: null } } },
  });
  const passar = (min: number) => { relogio.agora = new Date(relogio.agora.getTime() + min * 60_000); };
  return { p, enviados, passar, memoria };
}
const celular = '84900000099';

test('celular novo pede nome uma vez e depois reconhece a mesma conta', async () => {
  const { p, enviados } = preparar();
  const a = await p.pedirCodigo(celular);
  const c = await p.confirmar(a.id, enviados[0]);
  expect(c.nome).toBeNull();
  await p.criarConta(c.id, 'Pessoa Teste');
  const b = await p.pedirCodigo(celular);
  expect(await p.confirmar(b.id, enviados[1])).toMatchObject({ id: c.id, nome: 'Pessoa Teste', vinculos: { gestao: false, equipe: false } });
});

test('código errado não entra e a sexta tentativa bloqueia', async () => {
  const { p, enviados } = preparar();
  const a = await p.pedirCodigo(celular);
  for (let i = 0; i < 5; i++) await expect(p.confirmar(a.id, '000000')).rejects.toMatchObject({ codigo: 'CODIGO_ERRADO' });
  await expect(p.confirmar(a.id, enviados[0])).rejects.toMatchObject({ codigo: 'MUITAS_TENTATIVAS' });
});

test('código vence, e reenviar invalida o anterior', async () => {
  const { p, enviados, passar } = preparar();
  const a = await p.pedirCodigo(celular);
  passar(11);
  await expect(p.confirmar(a.id, enviados[0])).rejects.toMatchObject({ codigo: 'CODIGO_VENCIDO' });
  const b = await p.pedirCodigo(celular);
  passar(1);
  const c = await p.pedirCodigo(celular);
  await expect(p.confirmar(b.id, enviados[1])).rejects.toMatchObject({ codigo: 'CODIGO_VENCIDO' });
  expect((await p.confirmar(c.id, enviados[2])).celular).toBe(celular);
});

test('toque duplo confirma a mesma conta', async () => {
  const { p, enviados } = preparar();
  const a = await p.pedirCodigo(celular);
  const [x, y] = await Promise.all([p.confirmar(a.id, enviados[0]), p.confirmar(a.id, enviados[0])]);
  expect(x.id).toBe(y.id);
});

test('pedir de novo antes da hora devolve o mesmo pedido, sem outro envio', async () => {
  const { p, enviados } = preparar();
  const a = await p.pedirCodigo(celular);
  expect((await p.pedirCodigo(celular)).id).toBe(a.id);
  expect(enviados).toHaveLength(1);
});

test('o código não fica guardado no aparelho e os códigos são diferentes', async () => {
  const { p, enviados, memoria, passar } = preparar();
  const a = await p.pedirCodigo('84900000001');
  passar(2);
  await p.pedirCodigo('84900000001');
  expect(enviados[0]).not.toBe(enviados[1]);
  await expect(p.confirmar(a.id, enviados[0])).rejects.toBeTruthy();
  expect([...memoria.values()].join()).not.toContain(enviados[1]);
});
