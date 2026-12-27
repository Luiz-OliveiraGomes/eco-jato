import { daGestaoComum, coberturaPorBairro, pendencias, porcento, simularComissao } from '../dominio/painel';
import { emCapimMacio, preparar } from './mundo';

const abrir = async () => {
  const { m } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), { modo: 'escolhido', parceiroId: 'lia' });
  return { m, p, ver: () => m.gestaoParceiros.painel() };
};

test('aceite vira pendência de confirmação e some ao confirmar', async () => {
  const { m, p, ver } = await abrir();
  const minhas = async () => { const { rede, pedidos } = await ver(); return pendencias(rede, pedidos).filter((x) => x.rota.endsWith(p.id)).map((x) => x.titulo); };
  expect(await minhas()).toEqual([]);
  await m.parceiro.aceitar('lia', p.id, (await m.procura.acompanhar(p.id))!.convite!.id);
  expect(await minhas()).toEqual(['Confirmar Lia Maresia']);
  await m.gestaoParceiros.confirmar(p.id);
  expect(await minhas()).toEqual([]);
});

test('pedido sem prestador vem antes de cadastro para analisar', async () => {
  const { ver } = await abrir();
  const { rede, pedidos } = await ver();
  const lista = pendencias(rede, pedidos);
  const sem = lista.findIndex((x) => x.titulo === 'Pedido sem prestador');
  const cadastro = lista.findIndex((x) => x.titulo.startsWith('Cadastro de'));
  expect(sem).toBeGreaterThanOrEqual(0);
  expect(cadastro).toBeGreaterThan(sem);
});

test('quem pausa deixa de contar na cobertura', async () => {
  const { m, ver } = await abrir();
  const em = async () => coberturaPorBairro((await ver()).rede.parceiros).find((b) => b.nome === 'Capim Macio')!.quantos;
  const antes = await em();
  await m.parceiro.pausar('lia', true);
  expect(await em()).toBe(antes - 1);
});

test('mudar a comissão na simulação divide o mesmo total e não altera o combinado', async () => {
  const { ver } = await abrir();
  const { rede, pedidos } = await ver();
  const copia = JSON.stringify(rede);
  const [baixa, alta] = [10, 30].map((pct) => simularComissao(rede, pedidos, pct));
  expect(baixa.bruto).toBe(alta.bruto);
  expect(alta.comissao + alta.repasse).toBe(alta.bruto);
  expect(baixa.liquido - alta.liquido).toBe(alta.comissao - baixa.comissao);
  expect(baixa.porHora).toBeGreaterThan(alta.porHora);
  expect(JSON.stringify(rede)).toBe(copia);
});

test('a gestão comum não mostra pedido de parceiro sem divergência', async () => {
  const { p, ver } = await abrir();
  const { rede, pedidos } = await ver();
  expect(daGestaoComum(rede, pedidos).map((x) => x.id)).not.toContain(p.id);
  const travado = pedidos.map((x) => (x.id === p.id ? { ...x, divergencia: { estado: 'aguardando_gestao' } as never } : x));
  expect(daGestaoComum(rede, travado).map((x) => x.id)).toContain(p.id);
});

test('porcentagem sem base não inventa número', () => {
  expect(porcento(0, 0)).toBe('–');
  expect(porcento(9, 10)).toBe('90%');
});
