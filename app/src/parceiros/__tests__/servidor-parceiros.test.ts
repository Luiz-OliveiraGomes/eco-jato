import { poltrona, sofa } from '@/dominio/__tests__/exemplos';
import { emCapimMacio, fazer, pedidoConfirmado, preparar } from './mundo';

const lia = { modo: 'escolhido', parceiroId: 'lia' } as const;
const h = (data: string, inicio: number) => ({ data, inicio, fim: inicio + 60 });
const abertos = async (m: ReturnType<typeof preparar>['m'], quem: string, pedidoId: string) =>
  (await m.parceiro.convites(quem)).find((c) => c.pedido.id === pedidoId);

test('percurso inteiro: do pedido ao dinheiro do parceiro', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  expect(await m.cliente.pedido(id)).toMatchObject({ situacao: 'confirmado', valor: { centavos: 25000, origem: 'tabela' } });
  await fazer(m, 'lia', id);
  const p = await m.cliente.pedido(id);
  expect(p.situacao).toBe('concluido');
  expect(p.pecas[0].movelId).toBeTruthy();
  await m.procura.avaliar(id, { nota: 5, marcas: ['Pontual'], texto: '' });
  await expect(m.procura.avaliar(id, { nota: 1, marcas: [], texto: '' })).rejects.toMatchObject({ codigo: 'MUDANCA_NAO_PERMITIDA' });
  const g = (await m.parceiro.ganhos('lia')).find((x) => x.pedidoId === id)!;
  expect(g).toMatchObject({ estado: 'previsto', bruto: 25000, comissao: 5000, repasse: 20000 });
  const estado = async () => (await m.parceiro.ganhos('lia')).find((x) => x.pedidoId === id)!.estado;
  const saldo = async () => (await m.parceiro.carteira('lia')).saldos.disponivel;
  const antes = await saldo();
  await m.provedor.cobranca(id, { tipo: 'recebida', meio: 'pix', tarifa: 199, previstaPara: '2026-12-30' });
  expect(await estado()).toBe('a_receber');
  expect(await saldo()).toBe(antes);
  // O aviso pode chegar repetido: o repasse entra uma vez.
  await m.provedor.cobranca(id, { tipo: 'liberada' });
  await m.provedor.cobranca(id, { tipo: 'liberada' });
  expect(await estado()).toBe('disponivel');
  expect(await saldo()).toBe(antes + 20000);
  const eu = await m.parceiro.eu('lia');
  expect(eu.servicos).toBe(129);
  expect(eu.avaliacoes[0]).toMatchObject({ nota: 5 });
});

test('antes de confirmar, o parceiro vê bairro e conta, mas não rua, nome ou celular', async () => {
  const { m } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), lia);
  const c = (await abertos(m, 'lia', p.id))!;
  expect(c.pedido.endereco).toMatchObject({ bairro: 'Capim Macio', rua: '', numero: '', cep: '' });
  expect(c.pedido.contato).toEqual({ nome: '', celular: '' });
  expect(c.convite.condicoes.liquido).toBeGreaterThan(0);
  expect(await abertos(m, 'davi', p.id)).toBeUndefined();
  await m.parceiro.aceitar('lia', p.id, c.convite.id);
  expect((await m.parceiro.servico('lia', p.id)).pedido.endereco.rua).toBe('');
  await m.gestaoParceiros.confirmar(p.id);
  const visto = await m.parceiro.servico('lia', p.id);
  expect(visto.pedido.endereco.rua).toBe('Rua de Exemplo');
  expect(visto.pedido.contato.celular).toBe('');
  await expect(m.parceiro.servico('davi', p.id)).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
});

test('recusa: o cliente escolhe outra pessoa e o preço da tabela não muda', async () => {
  const { m } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), lia);
  await m.parceiro.recusar('lia', p.id, (await abertos(m, 'lia', p.id))!.convite.id, 'Horário');
  expect((await m.procura.acompanhar(p.id))!.vez).toBe('cliente_escolher');
  await m.procura.trocar(p.id, { modo: 'escolhido', parceiroId: 'davi' });
  expect((await m.cliente.pedido(p.id)).valor).toMatchObject({ centavos: 25000 });
  expect(await abertos(m, 'davi', p.id)).toBeTruthy();
});

test('Eco Jato escolhe: tenta outros sozinha e o cliente aprova o nome', async () => {
  const { m } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), { modo: 'eco' });
  const primeiro = (await m.procura.acompanhar(p.id))!.convite!;
  await m.parceiro.recusar(primeiro.parceiroId, p.id, primeiro.id, 'Longe');
  const segundo = (await m.procura.acompanhar(p.id))!.convite!;
  expect(segundo.parceiroId).not.toBe(primeiro.parceiroId);
  await m.parceiro.aceitar(segundo.parceiroId, p.id, segundo.id);
  expect((await m.procura.acompanhar(p.id))!.vez).toBe('cliente_aprovar');
  await expect(m.gestaoParceiros.confirmar(p.id)).rejects.toMatchObject({ codigo: 'MUDANCA_NAO_PERMITIDA' });
  await m.procura.aprovar(p.id, true);
  await m.gestaoParceiros.confirmar(p.id);
  expect((await m.cliente.pedido(p.id)).situacao).toBe('confirmado');
});

test('três recusas levam à gestão, que distribui; o cliente ainda aprova', async () => {
  const { m } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), { modo: 'eco' });
  for (let i = 0; i < 3; i++) {
    const c = (await m.procura.acompanhar(p.id))!.convite!;
    await m.parceiro.recusar(c.parceiroId, p.id, c.id, 'Agenda');
  }
  expect((await m.procura.acompanhar(p.id))!.vez).toBe('gestao_distribuir');
  const opcoes = await m.gestaoParceiros.candidatos(p.id);
  expect(opcoes.length).toBeGreaterThan(0);
  await m.gestaoParceiros.distribuir(p.id, opcoes[0].id);
  const c = (await m.procura.acompanhar(p.id))!.convite!;
  await m.parceiro.aceitar(c.parceiroId, p.id, c.id);
  expect((await m.procura.acompanhar(p.id))!.vez).toBe('cliente_aprovar');
});

test('convite vence sozinho e não pode mais ser aceito', async () => {
  const { m, relogio } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), lia);
  const c = (await abertos(m, 'lia', p.id))!.convite;
  relogio.agora = new Date(2026, 11, 28, 9, 31);
  await expect(m.parceiro.aceitar('lia', p.id, c.id)).rejects.toMatchObject({ codigo: 'CONVITE_ENCERRADO' });
  expect((await m.procura.acompanhar(p.id))!.vez).toBe('cliente_escolher');
});

test('dois convites no mesmo horário: só o primeiro aceite reserva', async () => {
  const { m } = preparar();
  const a = await m.procura.enviar(emCapimMacio(), lia);
  const b = await m.procura.enviar(emCapimMacio({ chave: 'chave-2' }), lia);
  const ca = (await abertos(m, 'lia', a.id))!;
  const cb = (await abertos(m, 'lia', b.id))!;
  await m.parceiro.aceitar('lia', a.id, ca.convite.id);
  await expect(m.parceiro.aceitar('lia', b.id, cb.convite.id)).rejects.toMatchObject({ codigo: 'HORARIO_OCUPADO' });
  expect((await abertos(m, 'lia', b.id))!.conflito).toBe(true);
});

test('resposta perdida: aceitar de novo não duplica nada', async () => {
  const { m, rede } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), lia);
  const c = (await abertos(m, 'lia', p.id))!.convite;
  rede.estado = 'resposta_perdida';
  await expect(m.parceiro.aceitar('lia', p.id, c.id)).rejects.toMatchObject({ codigo: 'SEM_RESPOSTA' });
  rede.estado = 'normal';
  await m.parceiro.aceitar('lia', p.id, c.id);
  expect((await m.procura.acompanhar(p.id))!.linha.filter((x) => x.texto === 'Lia Maresia aceitou')).toHaveLength(1);
});

test('envio repetido não cria outro pedido nem outro convite', async () => {
  const { m } = preparar();
  const [a, b] = await Promise.all([m.procura.enviar(emCapimMacio(), lia), m.procura.enviar(emCapimMacio(), lia)]);
  expect(a.id).toBe(b.id);
  expect((await m.parceiro.convites('lia')).filter((c) => c.pedido.id === a.id)).toHaveLength(1);
});

test('remarcar guarda o horário antigo até o parceiro aceitar o novo', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  await m.cliente.remarcar(id, h('2026-12-30', 780));
  expect((await m.cliente.pedido(id)).horario.data).toBe('2026-12-29');
  const c = (await abertos(m, 'lia', id))!;
  expect(c.convite).toMatchObject({ tipo: 'remarcacao', horario: { data: '2026-12-30' } });
  await m.parceiro.aceitar('lia', id, c.convite.id);
  expect(await m.cliente.pedido(id)).toMatchObject({ situacao: 'confirmado', horario: { data: '2026-12-30', inicio: 780 } });
});

test('recusar o novo horário mantém a visita antiga', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  await m.cliente.remarcar(id, h('2026-12-30', 780));
  await m.parceiro.recusar('lia', id, (await abertos(m, 'lia', id))!.convite.id, 'Agenda');
  expect(await m.cliente.pedido(id)).toMatchObject({ situacao: 'confirmado', horario: { data: '2026-12-29' } });
  expect((await m.procura.acompanhar(id))!.vez).toBe('confirmado');
});

test('cancelar retira o convite e libera o horário', async () => {
  const { m } = preparar();
  const p = await m.procura.enviar(emCapimMacio(), lia);
  await m.cliente.cancelar(p.id);
  expect(await abertos(m, 'lia', p.id)).toBeUndefined();
  const id = await pedidoConfirmado(m, emCapimMacio({ chave: 'chave-2' }));
  await m.cliente.cancelar(id);
  const terca = (await m.procura.dias('lia', 90)).find((d) => d.data === '2026-12-29')!;
  expect(terca.janelas.map((j) => j.inicio)).toContain(480);
});

test('desistência avisa e devolve a escolha ao cliente', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  await m.parceiro.desistir('lia', id, 'Imprevisto');
  expect(await m.cliente.pedido(id)).toMatchObject({ situacao: 'enviado' });
  expect((await m.procura.acompanhar(id))!.vez).toBe('cliente_escolher');
});

test('suspender retira convites e devolve visitas; pausar só some da busca', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  await m.parceiro.pausar('davi', true);
  const onde = { bairro: 'Capim Macio', cidade: 'Natal', pecas: [sofa()] };
  expect((await m.procura.profissionais(onde)).some((p) => p.id === 'davi')).toBe(false);
  await m.gestaoParceiros.decidirCadastro('lia', 'suspenso', 'Revisão');
  expect((await m.procura.acompanhar(id))!.vez).toBe('cliente_escolher');
  expect((await m.procura.profissionais(onde)).some((p) => p.id === 'lia')).toBe(false);
});

test('a busca pública não leva agenda interna, motivo nem indicadores', async () => {
  const { m } = preparar();
  const [p] = await m.procura.profissionais({ bairro: 'Tirol', cidade: 'Natal', pecas: [] });
  for (const k of ['disponibilidade', 'motivo', 'indicadores', 'situacao']) expect(p).not.toHaveProperty(k);
});

test('cadastro novo só recebe convite depois de aprovado', async () => {
  const { m } = preparar();
  const novo = await m.parceiro.novo();
  await expect(m.parceiro.enviarCadastro(novo.id)).rejects.toMatchObject({ codigo: 'CADASTRO_INCOMPLETO' });
  await m.parceiro.salvar(novo.id, { nome: 'Pessoa Teste', especialidades: ['sofa'], bairro: 'Capim Macio', disponibilidade: { dias: [1, 2, 3], inicio: 480, fim: 1080, bloqueios: [] } });
  await m.parceiro.enviarCadastro(novo.id);
  const onde = { bairro: 'Capim Macio', cidade: 'Natal', pecas: [sofa()] };
  expect((await m.procura.profissionais(onde)).some((p) => p.id === novo.id)).toBe(false);
  await m.gestaoParceiros.decidirCadastro(novo.id, 'ajustes', 'Conte mais sobre você');
  expect(await m.parceiro.eu(novo.id)).toMatchObject({ situacao: 'ajustes', motivo: 'Conte mais sobre você' });
  await m.parceiro.enviarCadastro(novo.id);
  await m.gestaoParceiros.decidirCadastro(novo.id, 'aprovado');
  expect((await m.procura.profissionais(onde)).some((p) => p.id === novo.id)).toBe(true);
});

test('peça diferente: a conta do parceiro acompanha o valor aceito', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  await fazer(m, 'lia', id, 'no_local');
  const acao = { id: 'd1', pedidoId: id, em: '2026-12-29T11:00:00.000Z', tipo: 'divergencia', pecaId: 'p1', opcoes: { lugares: '5', modelo: 'retratil', tecido: 'tecido' } } as const;
  await m.parceiro.registrar('lia', acao);
  await m.gestao.decidirDivergencia(id, { decisao: 'alterar', centavos: 31000 });
  await m.cliente.responderDivergencia(id, true);
  expect((await m.parceiro.servico('lia', id)).condicoes).toMatchObject({ bruto: 31000, comissao: 6200, repasse: 24800 });
});

test('visita perdida paga a taxa de exemplo ao parceiro', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  await fazer(m, 'lia', id, 'no_local');
  await m.parceiro.registrar('lia', { id: 'nr', pedidoId: id, em: '2026-12-29T11:00:00.000Z', tipo: 'situacao', para: 'nao_realizado' });
  expect((await m.parceiro.ganhos('lia')).find((g) => g.pedidoId === id)).toMatchObject({ estado: 'a_receber', repasse: 3000, comissao: 0 });
});

test('garantia segura o repasse até a gestão decidir e o retorno é pago', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m);
  await fazer(m, 'lia', id);
  await m.cliente.pedirAjuda({ pedidoId: id, etapa: 'concluido', assunto: 'Mancha', texto: 'Voltou' });
  await m.provedor.cobranca(id, { tipo: 'recebida', meio: 'pix', tarifa: 199, previstaPara: null });
  await m.provedor.cobranca(id, { tipo: 'liberada' });
  expect((await m.parceiro.ganhos('lia')).find((x) => x.pedidoId === id)!.estado).toBe('retido');
  const o = (await m.gestaoParceiros.painel()).rede.ocorrencias.find((x) => x.pedidoId === id)!;
  expect(o.tipo).toBe('garantia');
  await m.gestaoParceiros.decidirOcorrencia(o.id, 'retorno_pago');
  const g = (await m.parceiro.ganhos('lia')).filter((x) => x.pedidoId === id);
  expect(g).toHaveLength(2);
  expect(g.every((x) => x.estado === 'disponivel' && x.repasse > 0)).toBe(true);
});

test('comissão nova vale só para convites novos', async () => {
  const { m } = preparar();
  const a = await m.procura.enviar(emCapimMacio(), lia);
  await m.gestaoParceiros.mudarComissao(30);
  const b = await m.procura.enviar(emCapimMacio({ chave: 'chave-2', horario: h('2026-12-31', 480) }), lia);
  expect((await abertos(m, 'lia', a.id))!.convite.condicoes.comissaoPct).toBe(20);
  expect((await abertos(m, 'lia', b.id))!.convite.condicoes.comissaoPct).toBe(30);
});

test('a equipe própria não vê visitas de parceiros e nada se perde ao fechar', async () => {
  const { m, abrir } = preparar();
  const id = await pedidoConfirmado(m);
  expect((await m.equipe.agenda('2026-12-29')).some((p) => p.id === id)).toBe(false);
  expect((await abrir().cliente.pedido(id)).situacao).toBe('confirmado');
});

test('parceiro que não atende a peça, a área ou o horário é recusado no envio', async () => {
  const { m } = preparar();
  const manda = (r: ReturnType<typeof emCapimMacio>, parceiroId: string) => m.procura.enviar(r, { modo: 'escolhido', parceiroId });
  await expect(manda(emCapimMacio(), 'dara')).rejects.toMatchObject({ codigo: 'PARCEIRO_INDISPONIVEL' });
  await expect(manda(emCapimMacio(), 'raul')).rejects.toMatchObject({ codigo: 'PARCEIRO_INDISPONIVEL' });
  await expect(manda(emCapimMacio(), 'igor')).rejects.toMatchObject({ codigo: 'PARCEIRO_INDISPONIVEL' });
  await expect(manda(emCapimMacio({ horario: h('2026-12-28', 480) }), 'lia')).rejects.toMatchObject({ codigo: 'HORARIO_OCUPADO' });
});

test('preço pendente vai primeiro para a gestão, sem convidar ninguém', async () => {
  const { m } = preparar();
  const pecas = [sofa({ sinais: ['urina'], semFoto: 'pessoa' })];
  expect(await m.procura.temQuemAtenda({ bairro: 'Capim Macio', cidade: 'Natal', pecas })).toBe(false);
  const dia = (await m.procura.diasDaEco({ bairro: 'Capim Macio', cidade: 'Natal', pecas })).find((d) => d.janelas.length)!;
  const p = await m.procura.enviar(emCapimMacio({ pecas, horario: dia.janelas[0] }), { modo: 'eco' });
  expect(p).toMatchObject({ situacao: 'enviado', valor: { tipo: 'sob_consulta', conhecido: 25000 } });
  expect(await m.procura.acompanhar(p.id)).toBeNull();
  await m.gestao.analisar(p.id);
  await expect(m.gestao.enviarOrcamento(p.id, {}, [])).rejects.toMatchObject({ codigo: 'VALOR_PENDENTE' });
  await m.gestao.enviarOrcamento(p.id, { p1: 28000 }, []);
  expect(await m.cliente.aceitarOrcamento(p.id)).toMatchObject({ situacao: 'confirmado', valor: { centavos: 28000 } });
});

test('combo baixa o total do cliente e não mexe no repasse do parceiro', async () => {
  const { m } = preparar();
  const id = await pedidoConfirmado(m, emCapimMacio({ pecas: [sofa(), poltrona()] }));
  await m.gestao.aplicarCombo(id, ['p1', 'p2']);
  expect((await m.cliente.pedido(id)).valor).toMatchObject({ subtotal: 31000, desconto: 4650, centavos: 26350 });
  await expect(m.gestao.aplicarCombo(id, ['p1', 'p2'])).rejects.toMatchObject({ codigo: 'MUDANCA_NAO_PERMITIDA' });
  await fazer(m, 'lia', id);
  expect((await m.parceiro.ganhos('lia')).find((x) => x.pedidoId === id)).toMatchObject({ bruto: 31000, repasse: 24800 });
  expect((await m.cliente.pagamento(id)).centavos).toBe(26350);
});
