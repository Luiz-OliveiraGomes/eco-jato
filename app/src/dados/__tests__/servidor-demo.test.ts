import { semente } from '@/dados/semente';
import { bancoVazio, criarServidorDemo, type EstadoRede } from '@/dados/servidor-demo';
import { rascunhoPronto, sofa } from '@/dominio/__tests__/exemplos';
import { mudarQuantidade } from '@/dominio/rascunho';

function preparar(opcoes: { semear?: boolean } = {}) {
  const memoria = new Map<string, string>();
  const rede: { estado: EstadoRede } = { estado: 'normal' };
  let n = 0;
  const s = criarServidorDemo({
    guardar: async (v) => void memoria.set('b', v),
    ler: async () => memoria.get('b') ?? null,
    agora: () => new Date(2026, 11, 28, 9, 0),
    novoId: () => `id-${++n}`,
    rede: () => rede.estado,
    espera: 0,
    inicial: () => (opcoes.semear ? semente(new Date(2026, 11, 28, 9, 0)) : bancoVazio()),
  });
  return { s, rede, memoria };
}

test('sem rede o pedido não chega e o reenvio cria um só', async () => {
  const { s, rede } = preparar();
  rede.estado = 'sem_rede';
  await expect(s.cliente.enviar(rascunhoPronto())).rejects.toMatchObject({ codigo: 'SEM_CONEXAO' });
  rede.estado = 'normal';
  await s.cliente.enviar(rascunhoPronto());
  expect(await s.cliente.pedidos()).toHaveLength(1);
});

test('resposta perdida: o pedido chegou, o reenvio devolve o mesmo número', async () => {
  const { s, rede } = preparar();
  rede.estado = 'resposta_perdida';
  await expect(s.cliente.enviar(rascunhoPronto())).rejects.toMatchObject({ codigo: 'SEM_RESPOSTA' });
  rede.estado = 'normal';
  const p = await s.cliente.enviar(rascunhoPronto());
  const lista = await s.cliente.pedidos();
  expect(lista.map((x) => x.numero)).toEqual([p.numero]);
});

test('toque duplo envia um pedido só', async () => {
  const { s } = preparar();
  const [a, b] = await Promise.all([s.cliente.enviar(rascunhoPronto()), s.cliente.enviar(rascunhoPronto())]);
  expect(a.id).toBe(b.id);
  expect(await s.cliente.pedidos()).toHaveLength(1);
});

test('mesma chave com conteúdo diferente avisa em vez de trocar o pedido em silêncio', async () => {
  const { s } = preparar();
  await s.cliente.enviar(rascunhoPronto());
  await expect(s.cliente.enviar(mudarQuantidade(rascunhoPronto(), 'p2', 2))).rejects.toMatchObject({
    codigo: 'PEDIDO_JA_ENVIADO',
  });
});

test('duas pessoas disputam o mesmo horário e só uma fica com ele', async () => {
  const { s } = preparar();
  const r = await Promise.allSettled([
    s.cliente.enviar(rascunhoPronto({ chave: 'a' })),
    s.cliente.enviar(rascunhoPronto({ chave: 'b' })),
  ]);
  expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  expect(r.find((x) => x.status === 'rejected')).toMatchObject({ reason: { codigo: 'HORARIO_OCUPADO' } });
});

test('rascunho incompleto é recusado também no servidor', async () => {
  const { s } = preparar();
  await expect(s.cliente.enviar(rascunhoPronto({ pecas: [] }))).rejects.toMatchObject({ codigo: 'PEDIDO_INCOMPLETO' });
});

test('remarcar para horário ocupado mantém o antigo', async () => {
  const { s } = preparar();
  const p = await s.cliente.enviar(rascunhoPronto());
  const outro = { data: '2026-12-30', inicio: 480, fim: 540 };
  await s.demo.ocupar(outro);
  await expect(s.cliente.remarcar(p.id, outro)).rejects.toMatchObject({ codigo: 'HORARIO_OCUPADO' });
  expect((await s.cliente.pedido(p.id)).horario).toEqual(p.horario);
  const livre = { data: '2026-12-31', inicio: 480, fim: 540 };
  expect((await s.cliente.remarcar(p.id, livre)).horario).toEqual(livre);
});

test('cancelar solta o horário', async () => {
  const { s } = preparar();
  const p = await s.cliente.enviar(rascunhoPronto());
  expect(await s.cliente.horarioLivre(p.horario, 120)).toBe(false);
  await s.cliente.cancelar(p.id);
  expect(await s.cliente.horarioLivre(p.horario, 120)).toBe(true);
});

test('cliente não enxerga pedido de outra pessoa', async () => {
  const { s } = preparar({ semear: true });
  const daGestao = await s.gestao.pedidos();
  const deOutro = daGestao.find((p) => p.clienteId !== 'cliente-demo')!;
  await expect(s.cliente.pedido(deOutro.id)).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  expect((await s.cliente.pedidos()).every((p) => p.clienteId === 'cliente-demo')).toBe(true);
});

test('equipe recebe a agenda sem valor do serviço nem celular do cliente', async () => {
  const { s } = preparar({ semear: true });
  const agenda = await s.equipe.agenda('2026-12-28');
  expect(agenda.length).toBeGreaterThan(0);
  expect(agenda.every((p) => p.contato.celular === '' && p.valor.tipo === 'sob_consulta')).toBe(true);
});

test('do envio ao relatório: o móvel entra em Minha Casa com histórico', async () => {
  const { s } = preparar();
  const p = await s.cliente.enviar(rascunhoPronto({ pecas: [sofa()] }));
  await s.gestao.analisar(p.id);
  await s.gestao.enviarOrcamento(p.id, { p1: 15000 }, []);
  await s.cliente.aceitarOrcamento(p.id);
  const passo = (id: string, para: 'a_caminho' | 'no_local' | 'em_andamento' | 'concluido') =>
    s.equipe.registrar({ id, pedidoId: p.id, em: '2026-12-29T11:00:00.000Z', tipo: 'situacao', para });
  await passo('1', 'a_caminho');
  await passo('2', 'no_local');
  await passo('3', 'em_andamento');
  await s.equipe.registrar({ id: '4', pedidoId: p.id, em: '2026-12-29T12:00:00.000Z', tipo: 'peca', pecaId: 'p1', feita: true });
  await passo('5', 'concluido');
  await passo('5', 'concluido');
  const moveis = await s.cliente.moveis();
  expect(moveis).toHaveLength(1);
  expect((await s.cliente.pedido(p.id)).pecas[0].movelId).toBe(moveis[0].id);
});

test('ajuda fica presa ao pedido e à etapa', async () => {
  const { s } = preparar();
  const p = await s.cliente.enviar(rascunhoPronto());
  await s.cliente.pedirAjuda({ pedidoId: p.id, etapa: 'enviado', assunto: 'horario', texto: 'Posso mudar?' });
  const naGestao = (await s.gestao.pedidos())[0];
  expect(naGestao.ajudas[0]).toMatchObject({ etapa: 'enviado', assunto: 'horario', respondida: false });
});

test('os dados continuam depois de fechar o app', async () => {
  const { s, memoria } = preparar();
  await s.cliente.enviar(rascunhoPronto());
  expect(JSON.parse(memoria.get('b')!).pedidos).toHaveLength(1);
});

test('ao remarcar, a própria visita não bloqueia os horários vizinhos', async () => {
  const { s } = preparar();
  const p = await s.cliente.enviar(rascunhoPronto({ horario: { data: '2026-12-29', inicio: 780, fim: 840 } }));
  const inicios = async (id?: string) =>
    (await s.cliente.dias(p.duracaoMin, id)).find((d) => d.data === '2026-12-29')!.janelas.map((j) => j.inicio);
  expect(await inicios()).toEqual([480, 600]);
  expect(await inicios(p.id)).toEqual([480, 600, 780, 900]);
});
