import assert from 'node:assert/strict';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { test } from 'node:test';
import type { Horario, Pedido } from '@/dominio/tipos';
import * as entrada from '../functions/api/entrada/[acao].ts';
import * as gestao from '../functions/api/gestao/[acao].ts';
import * as rotas from '../functions/api/pedidos/[acao].ts';
import * as parceiro from '../functions/api/parceiro/[acao].ts';
import { criarTabelas } from './esquema.ts';
import { type BancoDePedidos } from './pedidos.ts';

const db = new DatabaseSync(':memory:');
type Pronto = { st: StatementSync; v: string[] };
/** O D1 de mentira: `batch` é uma transação, e as leituras devolvem `results`. */
const BANCO = {
  prepare: (sql: string) => ({
    bind: (...v: unknown[]) => {
      const st = () => db.prepare(sql), a = v as string[];
      // Só prepara ao usar, como o D1: num lote, o índice vem depois da tabela dele.
      return { get st() { return st(); }, v: a, first: async () => st().get(...a) ?? null, run: async () => st().run(...a) };
    },
  }),
  batch: async (c: unknown[]) => {
    await new Promise((r) => setTimeout(r, 1));
    db.exec('BEGIN');
    try {
      const r = (c as Pronto[]).map(({ st, v }) => (st.columns().length ? { results: st.all(...v) } : (st.run(...v), { results: [] })));
      db.exec('COMMIT');
      return r;
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  },
} as unknown as BancoDePedidos;
await criarTabelas(BANCO);

const site = 'http://localhost:8788';
const env = { BANCO, SEGREDO_ENTRADA: 'x'.repeat(40), CONTAS_DE_TESTE: '1', GESTAO: '84900000001', EQUIPE: '84900000003' };
type Rota = { onRequestPost: (c: never) => Promise<Response> };
const chamar = async (rota: Rota, acao: string, corpo: unknown, cookie = '', mais: { origem?: string; env?: object } = {}) => {
  const r = await rota.onRequestPost({ request: new Request(`${site}/api/x/${acao}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mais.origem ?? site, Cookie: cookie }, body: JSON.stringify(corpo) }), env: mais.env ?? env, params: { acao } } as never);
  return { status: r.status, cookie: r.headers.getSetCookie()[0]?.split(';')[0] ?? '', v: await r.json() };
};
async function entrar(celular: string, nome: string) {
  const p = await chamar(entrada, 'codigo', { celular });
  const { cookie, v } = await chamar(entrada, 'confirmar', { id: p.v.id, codigo: '123456' });
  if (!v.nome) await chamar(entrada, 'conta', { nome }, cookie);
  return cookie;
}
const colchao = { id: 'peca-1', tipo: 'colchao', opcoes: { tamanho: 'casal', cabeceira: 'nao' }, quantidade: 1, sinais: [], fotos: [], semFoto: null, descricao: '', movelId: null };
let n = 0;
const rascunho = (horario: Horario, mais: object = {}) => ({
  chave: `chave-de-teste-${String(++n).padStart(6, '0')}`, pecas: [colchao], horario, envio: 'nenhum',
  endereco: { cep: '59020100', rua: 'Rua do Teste', numero: '10', complemento: '', bairro: 'Tirol', cidade: 'Natal' }, contato: { nome: 'Marina', celular: '84900000010' }, ...mais,
});


const tirol = { bairro: 'Tirol', cidade: 'Natal' }, jpeg = `/9j/${'A'.repeat(40)}`;
const nina = await entrar('84900000014', 'Nina Prado'), empresa = await entrar('84900000001', 'Gestão'), ritaDaEquipe = await entrar('84900000003', 'Rita');
/** Uma conta com o cadastro já aprovado e ligado ao parceiro. */
async function parceira(celular: string, nome: string) {
  const cookie = await entrar(celular, nome);
  const ficha = { nome, celular, sobre: '', ...tirol, alcanceKm: 8, especialidades: ['sofa', 'colchao'], dias: [0, 1, 2, 3, 4, 5, 6], inicio: 480, fim: 1080, folgas: [] };
  const id = (await chamar(gestao, 'parceiro-salvar', { ficha }, empresa)).v.id as string;
  const conta = db.prepare('SELECT id FROM contas WHERE celular = ?').get(celular) as { id: string };
  db.prepare("INSERT INTO candidaturas (conta, id, situacao, versao, cpf, corpo) VALUES (?, ?, 'aprovado', 1, '', ?)").run(conta.id, `cand-${id}`, JSON.stringify({ parceiro: id }));
  return { cookie, id };
}
const lia = await parceira('84900000030', 'Lia'), davi = await parceira('84900000031', 'Davi');
const janelas = async (quem: string, pecas: unknown[] = [colchao]): Promise<Horario[]> => (await chamar(rotas, 'dias-do-parceiro', { parceiro: quem, pecas })).v.flatMap((d: { janelas: Horario[] }) => d.janelas);
const pedir = async (quem: string, i: number, mais: object = {}, pecas: unknown[] = [colchao]) =>
  (await chamar(rotas, 'enviar', { rascunho: rascunho((await janelas(quem, pecas))[i], { pecas, ...mais }), escolha: { parceiroId: quem } }, nina)).v as Pedido;
const dela = async (cookie = lia.cookie) => (await chamar(parceiro, 'inicio', {}, cookie)).v;
const oConvite = async (id: string, cookie = lia.cookie) => (await dela(cookie)).convites.find((c: { pedido: Pedido }) => c.pedido.id === id);
const oServico = async (id: string, cookie = lia.cookie) => (await dela(cookie)).servicos.find((s: { pedido: Pedido }) => s.pedido.id === id);
const naLista = async (id: string) => (await chamar(gestao, 'lista', {}, empresa)).v.find((x: { pedido: Pedido }) => x.pedido.id === id);
const acao = (pedidoId: string, mais: object) => ({ id: crypto.randomUUID(), pedidoId, em: new Date().toISOString(), ...mais });
const registrar = (a: object, cookie = lia.cookie) => chamar(parceiro, 'registrar', { acao: a }, cookie);

test('o convite chega só a quem foi escolhido, sem nome, rua nem celular do cliente', async () => {
  const p = await pedir(lia.id, 8);
  const c = await oConvite(p.id);
  assert.equal(c.convite.condicoes.repasse, 12000);
  assert.equal(c.pedido.endereco.bairro, 'Tirol');
  const texto = JSON.stringify(await dela());
  for (const x of ['Marina', 'Rua do Teste', '59020100', '84900000010', p.clienteId, p.chave]) assert.ok(!texto.includes(x), x);
  assert.equal((await dela(davi.cookie)).convites.length, 0);
  for (const quem of [nina, empresa, ritaDaEquipe]) assert.equal((await chamar(parceiro, 'inicio', {}, quem)).status, 404);
  assert.equal((await chamar(parceiro, 'inicio', {})).status, 401);
  for (const nome of ['aceitar', 'recusar']) assert.notEqual((await chamar(parceiro, nome, { id: p.id, convite: c.convite.id }, davi.cookie)).status, 200, nome);
  assert.equal((await naLista(p.id)).rede.vez, 'parceiro', 'nada mudou');
  await chamar(rotas, 'cancelar', { id: p.id }, nina);
  assert.equal(await oConvite(p.id), undefined, 'cancelado, some');
});

test('aceitou: já confirma, entra na agenda com endereço e vai até o fim', async () => {
  const p = await pedir(lia.id, 10), { convite } = await oConvite(p.id);
  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'a_caminho' }))).status, 404, 'antes de aceitar não é dela');
  assert.equal((await chamar(parceiro, 'foto', { pedido: p.id, id: 'foto-antes', corpo: jpeg }, lia.cookie)).status, 404);
  for (let i = 0; i < 2; i++) assert.equal((await chamar(parceiro, 'aceitar', { id: p.id, convite: convite.id }, lia.cookie)).status, 200, 'repetir não muda nada');
  assert.deepEqual([(await naLista(p.id)).pedido.situacao, (await naLista(p.id)).rede.vez], ['confirmado', 'confirmado']);
  const s = await oServico(p.id);
  assert.deepEqual([s.pedido.contato, s.pedido.endereco.rua, s.pedido.valor.tipo], [{ nome: 'Marina', celular: '' }, 'Rua do Teste', 'sob_consulta']);
  assert.ok(!(await janelas(lia.id)).some((h) => h.data === p.horario.data && h.inicio === p.horario.inicio), 'o horário é dela');

  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'a_caminho' }), davi.cookie)).status, 404);
  for (const para of ['a_caminho', 'no_local', 'em_andamento']) assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para }))).status, 200, para);
  const foto = acao(p.id, { tipo: 'foto', pecaId: 'peca-1', momento: 'antes', foto: { id: 'foto-1', uri: '', em: '' } });
  assert.equal((await registrar(foto)).v.erro, 'PEDIDO_INCOMPLETO', 'a foto vai antes do registro');
  assert.equal((await chamar(parceiro, 'foto', { pedido: p.id, id: 'foto-1', corpo: jpeg }, davi.cookie)).status, 404);
  assert.equal((await chamar(parceiro, 'foto', { pedido: p.id, id: 'foto-1', corpo: jpeg }, lia.cookie)).status, 200);
  assert.equal((await registrar(foto)).status, 200);
  assert.equal((await chamar(parceiro, 'ver-foto', { id: 'foto-1' }, lia.cookie)).v.corpo, jpeg);
  assert.equal((await chamar(parceiro, 'ver-foto', { id: 'foto-1' }, davi.cookie)).status, 404);
  assert.equal((await registrar(acao(p.id, { tipo: 'peca', pecaId: 'de-outro', feita: true }))).status, 404);
  await registrar(acao(p.id, { tipo: 'peca', pecaId: 'peca-1', feita: true }));
  const fim = acao(p.id, { tipo: 'situacao', para: 'concluido' });
  for (let i = 0; i < 2; i++) { const r = await registrar(fim); assert.deepEqual([r.status, r.v.situacao, r.v.clienteId], [200, 'concluido', '']); }
  assert.equal((await naLista(p.id)).pedido.situacao, 'concluido');
  const [g] = (await dela()).ganhos;
  assert.deepEqual([g.pedidoId, g.repasse, g.feito, g.estado], [p.id, 12000, true, 'previsto']);
  await chamar(gestao, 'receber', { id: p.id, meio: 'pix' }, empresa);
  assert.equal((await dela()).ganhos[0].estado, 'disponivel');
});

test('recusar ou desistir devolve o pedido, e a empresa vê', async () => {
  const p = await pedir(lia.id, 14), { convite } = await oConvite(p.id);
  await chamar(parceiro, 'recusar', { id: p.id, convite: convite.id, motivo: 'Fica longe' }, lia.cookie);
  assert.equal(await oConvite(p.id), undefined);
  assert.equal((await naLista(p.id)).rede.vez, 'cliente_escolher');
  assert.equal((await chamar(parceiro, 'aceitar', { id: p.id, convite: convite.id }, lia.cookie)).v.erro, 'CONVITE_ENCERRADO');

  await chamar(rotas, 'trocar', { id: p.id, escolha: { parceiroId: davi.id } }, nina);
  await chamar(parceiro, 'aceitar', { id: p.id, convite: (await oConvite(p.id, davi.cookie)).convite.id }, davi.cookie);
  assert.ok(!JSON.stringify((await oServico(p.id, davi.cookie)).atribuicao).includes('Lia'), 'não conta quem recusou antes');
  assert.equal((await chamar(parceiro, 'desistir', { id: p.id, motivo: 'Imprevisto' }, lia.cookie)).status, 404);
  assert.equal((await chamar(parceiro, 'desistir', { id: p.id, motivo: 'Imprevisto' }, davi.cookie)).status, 200);
  assert.deepEqual([await oServico(p.id, davi.cookie), (await naLista(p.id)).pedido.situacao], [undefined, 'enviado']);
});

test('sem preço: aceita, espera o valor da empresa e o sim do cliente', async () => {
  const pecas = [{ ...colchao, id: 'sofa-4', tipo: 'sofa', opcoes: { modelo: 'fixo', lugares: '4', tecido: 'couro' } }], p = await pedir(lia.id, 18, {}, pecas);
  const { convite } = await oConvite(p.id);
  assert.equal(convite.condicoes.bruto, 0);
  await chamar(parceiro, 'aceitar', { id: p.id, convite: convite.id }, lia.cookie);
  const antes = await oServico(p.id);
  assert.deepEqual([antes.atribuicao.vez, antes.pedido.endereco.rua], ['gestao_confirmar', '']);
  assert.ok(!(await dela()).ganhos.some((g: { pedidoId: string }) => g.pedidoId === p.id), 'sem valor não há ganho previsto');
  await chamar(gestao, 'valor', { id: p.id, precos: { 'sofa-4': 26000 }, combo: [] }, empresa);
  await chamar(rotas, 'aceitar', { id: p.id }, nina);
  const depois = await oServico(p.id);
  assert.deepEqual([depois.atribuicao.vez, depois.condicoes.repasse, depois.pedido.endereco.rua], ['confirmado', 19500, 'Rua do Teste']);
});

test('pausar e fechar um dia valem na hora para quem escolhe', async () => {
  const dia = (await janelas(davi.id)).at(-1)!.data, tem = async () => (await janelas(davi.id)).some((h) => h.data === dia);
  assert.equal((await chamar(parceiro, 'fechar-dia', { data: dia, fechado: true }, davi.cookie)).status, 200);
  assert.equal(await tem(), false);
  await chamar(parceiro, 'fechar-dia', { data: dia, fechado: false }, davi.cookie);
  assert.equal(await tem(), true);
  for (const data of ['2020-01-01', 'x', '']) assert.equal((await chamar(parceiro, 'fechar-dia', { data, fechado: true }, davi.cookie)).status, 400, data);
  const naBusca = async () => (await chamar(rotas, 'parceiros', { ...tirol, pecas: [colchao] })).v.some((q: { id: string }) => q.id === davi.id);
  await chamar(parceiro, 'pausar', { pausado: true }, davi.cookie);
  assert.equal(await naBusca(), false);
  await chamar(parceiro, 'pausar', { pausado: false }, davi.cookie);
  assert.equal(await naBusca(), true);
});

const cpf = '52998224725', dados = { tipo: 'cpf', chave: '529.982.247-25', titular: 'Lia Maresia', instituicao: 'Nubank' };
/** Do pedido até a limpeza terminada. */
const concluir = async (i: number) => {
  const p = await pedir(lia.id, i);
  await chamar(parceiro, 'aceitar', { id: p.id, convite: (await oConvite(p.id)).convite.id }, lia.cookie);
  for (const para of ['a_caminho', 'no_local', 'em_andamento', 'concluido']) assert.equal((await chamar(gestao, 'avancar', { id: p.id, para }, empresa)).status, 200, para);
  return p;
};
const saldo = async (cookie = lia.cookie) => (await dela(cookie)).carteira.saldos.disponivel as number;
const pagamentos = async () => (await chamar(gestao, 'pagamentos', {}, empresa)).v;

test('o cliente paga, a parte do parceiro entra no saldo, ele resgata e a empresa marca o Pix', async () => {
  const p = await concluir(2), antes = await saldo();
  await chamar(gestao, 'receber', { id: p.id, meio: 'pix' }, empresa);
  assert.equal(await saldo() - antes, 12000);
  await chamar(gestao, 'receber', { id: p.id, meio: 'pix' }, empresa);
  assert.equal(await saldo() - antes, 12000, 'marcar de novo não paga duas vezes');
  assert.equal(await saldo(davi.cookie), 0);

  const pedirPix = (chave: string, centavos: number, cookie = lia.cookie) => chamar(parceiro, 'resgatar', { chave, centavos }, cookie);
  assert.equal((await pedirPix('resgate-0001', 5000)).v.erro, 'SEM_CONTA_PARA_RECEBER');
  for (const x of [{ chave: '111.111.111-11' }, { titular: '' }, { tipo: 'email' }]) assert.equal((await chamar(parceiro, 'pix', { ...dados, ...x }, lia.cookie)).v.erro, 'PIX_INVALIDO');
  assert.equal((await chamar(parceiro, 'pix', dados, lia.cookie)).status, 200);
  assert.ok(!JSON.stringify(await dela()).includes(cpf), 'a chave inteira não volta para o aplicativo');
  assert.equal((await pedirPix('resgate-0002', 99_999_00)).v.erro, 'SALDO_INSUFICIENTE');

  const [a, b] = await Promise.all([pedirPix('resgate-0003', antes + 12000), pedirPix('resgate-0003', antes + 12000)]);
  assert.equal(a.v.id, b.v.id, 'dois toques, um resgate');
  assert.equal(await saldo(), 0);
  assert.equal((await pedirPix('resgate-0004', 100)).v.erro, 'SALDO_INSUFICIENTE');
  assert.equal((await chamar(gestao, 'receber', { id: p.id, meio: null }, empresa)).v.erro, 'JA_REPASSADO');
  assert.ok((await naLista(p.id)).recebido);

  const aberto = (await pagamentos()).abertos.find((x: { id: string }) => x.id === a.v.id);
  assert.deepEqual([aberto.pix, aberto.titular, aberto.centavos, aberto.nome], [cpf, 'Lia Maresia', antes + 12000, 'Lia']);
  for (const cookie of [lia.cookie, nina, ritaDaEquipe]) for (const acao of ['pagamentos', 'pagar', 'liberar-ida']) assert.equal((await chamar(gestao, acao, { id: a.v.id, pago: true }, cookie)).status, 404);
  assert.equal((await chamar(parceiro, 'resgate', { id: a.v.id }, davi.cookie)).status, 404);

  assert.equal((await chamar(gestao, 'pagar', { id: a.v.id, pago: true }, empresa)).status, 200);
  assert.equal((await chamar(parceiro, 'resgate', { id: a.v.id }, lia.cookie)).v.estado, 'enviado');
  assert.equal((await chamar(gestao, 'pagar', { id: a.v.id, pago: false }, empresa)).v.erro, 'MUDANCA_NAO_PERMITIDA', 'pago não volta');
  assert.equal((db.prepare('SELECT pix FROM resgates WHERE id = ?').get(a.v.id) as { pix: string }).pix, '', 'paga, a chave inteira sai');
  assert.equal(await saldo(), 0);
});

test('Pix que não saiu volta para o saldo, com o motivo', async () => {
  const p = await concluir(14);
  await chamar(gestao, 'receber', { id: p.id, meio: 'cartao' }, empresa);
  const antes = await saldo(), r = (await chamar(parceiro, 'resgatar', { chave: 'resgate-0010', centavos: antes }, lia.cookie)).v;
  assert.equal(await saldo(), 0);
  await chamar(gestao, 'pagar', { id: r.id, pago: false, motivo: 'Chave não existe' }, empresa);
  const depois = (await chamar(parceiro, 'resgate', { id: r.id }, lia.cookie)).v;
  assert.deepEqual([await saldo(), depois.estado, depois.motivo], [antes, 'falhou', 'Chave não existe']);
  // Sem resgate, dá para desfazer o recebimento.
  assert.equal((await chamar(gestao, 'receber', { id: p.id, meio: null }, empresa)).status, 200);
  assert.equal(await saldo(), antes - 12000);
});

test('quem a empresa cadastrou à mão entra pelo celular confirmado', async () => {
  const ficha = (nome: string, celular: string) => ({ nome, celular, sobre: '', ...tirol, alcanceKm: 8, especialidades: ['sofa', 'colchao'], dias: [1, 2, 3, 4, 5], inicio: 480, fim: 1080, folgas: [] });
  const id = (await chamar(gestao, 'parceiro-salvar', { ficha: ficha('Rui', '84900000040') }, empresa)).v.id;
  const rui = await entrar('84900000040', 'Rui Lima');
  const { cadastro } = (await chamar(parceiro, 'cadastro', {}, rui)).v;
  assert.deepEqual([cadastro.situacao, cadastro.dados.nome, cadastro.dados.cidade], ['aprovado', 'Rui', 'Natal']);
  assert.equal((await dela(rui)).eu.id, id);
  // O mesmo celular em dois cadastros: não dá para saber qual é.
  for (const nome of ['Caio', 'Beto']) assert.equal((await chamar(gestao, 'parceiro-salvar', { ficha: ficha(nome, '84900000041') }, empresa)).status, 200);
  const dois = await entrar('84900000041', 'Dois');
  assert.equal((await chamar(parceiro, 'inicio', {}, dois)).status, 404);
  assert.equal((await chamar(parceiro, 'cadastro', {}, dois)).v.cadastro, null);
  // Trocou o celular na ficha: o antigo deixa de entrar.
  await chamar(gestao, 'parceiro-salvar', { id, ficha: ficha('Rui', '84900000042') }, empresa);
  assert.equal((await chamar(parceiro, 'inicio', {}, rui)).status, 404);
});

test('o aviso sai para o aparelho certo, sem dado do cliente, e o aparelho que sumiu é esquecido', async () => {
  const saiu: { to: string; title: string }[][] = [], de = globalThis.fetch;
  let resposta: object = { data: [{ status: 'ok' }] };
  globalThis.fetch = (async (_: string, o: { body: string }) => { saiu.push(JSON.parse(o.body)); return Response.json(resposta); }) as unknown as typeof fetch;
  try {
    const endereco = 'ExponentPushToken[aparelho-da-lia-1]';
    for (const x of ['http://fora', 'ExponentPushToken[x]']) assert.equal((await chamar(parceiro, 'aparelho', { endereco: x }, lia.cookie)).status, 404);
    assert.equal((await chamar(parceiro, 'aparelho', { endereco }, nina)).status, 404);
    await chamar(parceiro, 'aparelho', { endereco }, lia.cookie);
    await pedir(davi.id, 20);
    assert.equal(saiu.length, 0);
    const p = await pedir(lia.id, 20);
    assert.deepEqual(saiu.map((l) => l.map((m) => [m.to, m.title])), [[[endereco, 'Novo convite']]]);
    assert.doesNotMatch(JSON.stringify(saiu), /Marina|Tirol|Rua|8490|R\$/);
    await chamar(parceiro, 'aceitar', { id: p.id, convite: (await oConvite(p.id)).convite.id }, lia.cookie);
    assert.equal(saiu.length, 1, 'ninguém é avisado do que acabou de fazer');
    resposta = { data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] };
    await chamar(rotas, 'cancelar', { id: p.id }, nina);
    assert.equal(saiu[1][0].title, 'Visita cancelada');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM aparelhos').get()!.n, 0);
  } finally { globalThis.fetch = de; }
});
