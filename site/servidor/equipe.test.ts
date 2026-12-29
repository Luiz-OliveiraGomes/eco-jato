import assert from 'node:assert/strict';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { test } from 'node:test';
import type { Horario, Pedido } from '@/dominio/tipos';
import * as entrada from '../functions/api/entrada/[acao].ts';
import * as equipe from '../functions/api/equipe/[acao].ts';
import * as gestao from '../functions/api/gestao/[acao].ts';
import * as rotas from '../functions/api/pedidos/[acao].ts';
import { criarTabelas } from './esquema.ts';
import type { BancoDePedidos } from './pedidos.ts';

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
const env = { BANCO, SEGREDO_ENTRADA: 'x'.repeat(40), CONTAS_DE_TESTE: '1', GESTAO: '(84) 90000-0001', EQUIPE: '84 90000-0003, 84900000005' };
type Rota = { onRequestPost: (c: never) => Promise<Response> };
const chamar = async (rota: Rota, acao: string, corpo: unknown, cookie = '') => {
  const r = await rota.onRequestPost({ request: new Request(`${site}/api/x/${acao}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(corpo) }), env, params: { acao } } as never);
  return { status: r.status, cookie: r.headers.getSetCookie()[0]?.split(';')[0] ?? '', v: await r.json() };
};
async function entrar(celular: string, nome: string) {
  const p = await chamar(entrada, 'codigo', { celular });
  const { cookie } = await chamar(entrada, 'confirmar', { id: p.v.id, codigo: '123456' });
  const criada = await chamar(entrada, 'conta', { nome }, cookie);
  return { cookie, criada: criada.v };
}
const marina = await entrar('84900000010', 'Marina'), empresa = await entrar('84900000001', 'Gestão'), rita = await entrar('84900000003', 'Rita');

const sofa = { id: 'peca-1', tipo: 'sofa', opcoes: { tamanho: '2' }, quantidade: 1, sinais: [], fotos: [], semFoto: null, descricao: '', movelId: null };
const colchao = { ...sofa, tipo: 'colchao', opcoes: { tamanho: 'casal', cabeceira: 'nao' } };
const jpeg = '/9j/' + 'A'.repeat(40);
let n = 0;
async function pedir(pecas: unknown[] = [colchao], quando?: Horario, escolha?: object): Promise<Pedido> {
  // Cada conta só pode ter alguns pedidos abertos. Os dos testes anteriores não contam.
  db.exec('UPDATE pedidos SET aberto = 0');
  const [livre] = (await chamar(rotas, 'dias', { pecas })).v.flatMap((d: { janelas: Horario[] }) => d.janelas), horario = quando ?? livre;
  const r = await chamar(rotas, 'enviar', { escolha, rascunho: {
    chave: `chave-da-equipe-${String(++n).padStart(6, '0')}`, pecas, horario, envio: 'nenhum',
    endereco: { cep: '59020100', rua: 'Rua do Teste', numero: '10', complemento: '', bairro: 'Tirol', cidade: 'Natal' }, contato: { nome: 'Marina', celular: '84900000010' },
  } }, marina.cookie);
  assert.equal(r.status, 200, JSON.stringify(r.v));
  return r.v;
}
const confirmado = async () => {
  const p = await pedir();
  assert.equal((await chamar(gestao, 'confirmar', { id: p.id }, empresa.cookie)).status, 200);
  return p;
};
let acoes = 0;
const acao = (pedidoId: string, mais: object) => ({ id: `acao-${++acoes}`, pedidoId, em: new Date().toISOString(), ...mais });
const registrar = (a: object, cookie = rita.cookie) => chamar(equipe, 'registrar', { acao: a }, cookie);
const doCliente = async (id: string): Promise<Pedido> => (await chamar(rotas, 'um', { id }, marina.cookie)).v.pedido;

test('o servidor diz a área de cada celular', async () => {
  assert.deepEqual(rita.criada.vinculos, { gestao: false, equipe: true, parceiroId: null });
  assert.deepEqual(empresa.criada.vinculos, { gestao: true, equipe: false, parceiroId: null });
  assert.deepEqual(marina.criada.vinculos, { gestao: false, equipe: false, parceiroId: null });
  assert.equal((await chamar(entrada, 'eu', {}, rita.cookie)).v.vinculos.equipe, true);
  const p = await chamar(entrada, 'codigo', { celular: '84900000005' });
  assert.equal((await chamar(entrada, 'confirmar', { id: p.v.id, codigo: '123456' })).v.vinculos.equipe, true);
});

test('só a equipe entra na área da equipe', async () => {
  const p = await confirmado();
  for (const [nome, corpo] of [['agenda', { data: p.horario.data }], ['registrar', { acao: acao(p.id, { tipo: 'situacao', para: 'a_caminho' }) }], ['foto', { pedido: p.id, id: 'f', corpo: jpeg }], ['ver-foto', { id: 'f' }]] as const) {
    assert.equal((await chamar(equipe, nome, corpo)).v.erro, 'SEM_SESSAO', nome);
    assert.equal((await chamar(equipe, nome, corpo, marina.cookie)).v.erro, 'NAO_ENCONTRADO', nome);
    assert.equal((await chamar(equipe, nome, corpo, empresa.cookie)).v.erro, 'NAO_ENCONTRADO', nome);
  }
  assert.equal((await chamar(gestao, 'lista', {}, rita.cookie)).v.erro, 'NAO_ENCONTRADO', 'a equipe não entra na gestão');
  assert.equal((await doCliente(p.id)).situacao, 'confirmado');
});

test('a agenda traz só visita confirmada, sem celular, preço nem ajuda', async () => {
  const novo = await pedir(), certo = await confirmado();
  await chamar(rotas, 'ajuda', { id: certo.id, assunto: 'outro', texto: 'segredo do cliente' }, marina.cookie);
  const { v, status } = await chamar(equipe, 'agenda', { data: certo.horario.data }, rita.cookie);
  assert.equal(status, 200);
  const visita = v.find((x: Pedido) => x.id === certo.id);
  assert.equal(visita.endereco.rua, 'Rua do Teste');
  assert.equal(v.some((x: Pedido) => x.id === novo.id), false);
  const tudo = JSON.stringify(v);
  for (const oculto of ['84900000010', '16000', 'segredo do cliente']) assert.equal(tudo.includes(oculto), false, oculto);
  assert.equal(JSON.stringify((await registrar(acao(certo.id, { tipo: 'observacao', texto: 'oi' }))).v).includes('84900000010'), false);
});

test('a agenda não abre dias distantes nem data inválida', async () => {
  for (const data of ['2020-01-01', '2099-01-01', '', 'x', null]) assert.equal((await chamar(equipe, 'agenda', { data }, rita.cookie)).v.erro, 'NAO_ENCONTRADO', String(data));
});

test('da saída à conclusão, o cliente vê cada etapa e a foto', async () => {
  const p = await confirmado();
  for (const para of ['a_caminho', 'no_local', 'em_andamento']) {
    assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para }))).v.situacao, para);
    assert.equal((await doCliente(p.id)).situacao, para);
  }
  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'concluido' }))).v.erro, 'PECA_PENDENTE');
  const foto = { id: 'foto-da-visita', uri: 'file:///aparelho/x.jpg', em: new Date().toISOString() };
  const comFoto = acao(p.id, { tipo: 'foto', pecaId: 'peca-1', momento: 'depois', foto });
  assert.equal((await registrar(comFoto)).v.erro, 'PEDIDO_INCOMPLETO', 'a foto precisa chegar antes');
  for (let i = 0; i < 2; i++) assert.equal((await chamar(equipe, 'foto', { pedido: p.id, id: foto.id, corpo: jpeg }, rita.cookie)).status, 200);
  for (let i = 0; i < 2; i++) assert.equal((await registrar(comFoto)).status, 200);
  await registrar(acao(p.id, { tipo: 'peca', pecaId: 'peca-1', feita: true }));
  await registrar(acao(p.id, { tipo: 'observacao', texto: 'Tudo certo' }));
  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'concluido' }))).v.situacao, 'concluido');

  const visto = await doCliente(p.id);
  assert.equal(visto.situacao, 'concluido');
  assert.equal(visto.execucao.observacao, 'Tudo certo');
  assert.deepEqual(visto.execucao.fotos.map((f) => f.foto.uri), ['foto:foto-da-visita'], 'uma só, sem o caminho do aparelho');
  assert.equal(visto.valor.tipo === 'definido' && visto.valor.centavos, 16000, 'a equipe não apaga o preço');
  assert.equal(visto.contato.celular, '84900000010');
  assert.equal((await chamar(rotas, 'ver-foto', { id: foto.id }, marina.cookie)).v.corpo, jpeg);
  assert.equal((await chamar(equipe, 'ver-foto', { id: foto.id }, rita.cookie)).v.corpo, jpeg);
  assert.equal((await chamar(rotas, 'moveis', {}, marina.cookie)).v.length, 1, 'a peça entra em Minha Casa');
});

test('ação repetida não repete a etapa', async () => {
  const p = await confirmado(), a = acao(p.id, { tipo: 'situacao', para: 'a_caminho' });
  await registrar(a);
  assert.equal((await registrar(a)).status, 200);
  assert.equal((await doCliente(p.id)).historico.filter((h) => h.situacao === 'a_caminho').length, 1);
});

test('nada entra em pedido não confirmado, cancelado ou com peça que não existe', async () => {
  const novo = await pedir();
  assert.equal((await registrar(acao(novo.id, { tipo: 'observacao', texto: 'x' }))).v.erro, 'NAO_ENCONTRADO');
  assert.equal((await chamar(equipe, 'foto', { pedido: novo.id, id: 'foto-solta', corpo: jpeg }, rita.cookie)).v.erro, 'NAO_ENCONTRADO');
  const p = await confirmado();
  for (const mais of [{ tipo: 'peca', pecaId: 'outra', feita: true }, { tipo: 'nada' }, { tipo: 'situacao', para: 'confirmado' }, { tipo: 'situacao', para: 'cancelado' }]) {
    assert.notEqual((await registrar(acao(p.id, mais))).status, 200, JSON.stringify(mais));
  }
  await chamar(rotas, 'cancelar', { id: p.id }, marina.cookie);
  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'a_caminho' }))).v.erro, 'NAO_ENCONTRADO');
});

test('a equipe não abre foto de pedido que ainda não foi confirmado', async () => {
  assert.equal((await chamar(rotas, 'foto', { id: 'foto-do-cliente', corpo: jpeg }, marina.cookie)).status, 200);
  const p = await pedir([{ ...colchao, fotos: [{ id: 'foto-do-cliente', uri: 'foto:foto-do-cliente', em: new Date().toISOString() }] }]);
  assert.equal((await chamar(equipe, 'ver-foto', { id: 'foto-do-cliente' }, rita.cookie)).v.erro, 'NAO_ENCONTRADO');
  await chamar(gestao, 'confirmar', { id: p.id }, empresa.cookie);
  assert.equal((await chamar(equipe, 'ver-foto', { id: 'foto-do-cliente' }, rita.cookie)).v.corpo, jpeg);
});

test('hora do aparelho adiantada não vai para o histórico', async () => {
  const p = await confirmado();
  await registrar({ ...acao(p.id, { tipo: 'situacao', para: 'a_caminho' }), em: '2099-01-01T00:00:00.000Z' });
  assert.equal((await doCliente(p.id)).historico.at(-1)!.em < new Date(Date.now() + 1000).toISOString(), true);
});

test('peça diferente: a equipe avisa, a gestão propõe e o cliente aceita', async () => {
  const p = await confirmado();
  for (const para of ['a_caminho', 'no_local']) await registrar(acao(p.id, { tipo: 'situacao', para }));
  const r = await registrar(acao(p.id, { tipo: 'divergencia', pecaId: 'peca-1', opcoes: { tamanho: 'queen', cabeceira: 'nao', invento: 'x' } }));
  assert.equal(r.v.divergencia.estado, 'aguardando_gestao');
  assert.equal('invento' in r.v.divergencia.opcoes, false);
  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'em_andamento' }))).v.erro, 'REVISAO_PENDENTE');
  assert.equal((await chamar(gestao, 'divergencia', { id: p.id, decisao: 'alterar', centavos: 18000 }, rita.cookie)).v.erro, 'NAO_ENCONTRADO');
  for (const centavos of [0, -1, 1.5, '18000', undefined]) assert.notEqual((await chamar(gestao, 'divergencia', { id: p.id, decisao: 'alterar', centavos }, empresa.cookie)).status, 200, String(centavos));
  assert.equal((await chamar(gestao, 'divergencia', { id: p.id, decisao: 'alterar', centavos: 18000 }, empresa.cookie)).v.divergencia.estado, 'aguardando_cliente');
  const aceito = (await chamar(rotas, 'divergencia', { id: p.id, aceita: true }, marina.cookie)).v;
  assert.equal(aceito.valor.centavos, 18000);
  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'em_andamento' }))).v.situacao, 'em_andamento');
});

test('visita de um parceiro não é da equipe', async () => {
  const ficha = { nome: 'Lia Maresia', celular: '84900000030', sobre: '', bairro: 'Tirol', cidade: 'Natal', alcanceKm: 8, especialidades: ['sofa', 'colchao'], dias: [1, 2, 3, 4, 5, 6], inicio: 480, fim: 1080, folgas: [] };
  const lia = (await chamar(gestao, 'parceiro-salvar', { ficha }, empresa.cookie)).v.id;
  const [horario] = (await chamar(rotas, 'dias-do-parceiro', { parceiro: lia, pecas: [colchao] })).v.flatMap((d: { janelas: Horario[] }) => d.janelas);
  const p: Pedido = await pedir([colchao], horario, { parceiroId: lia });
  await chamar(gestao, 'parceiro-respondeu', { id: p.id, sim: true }, empresa.cookie);
  await chamar(gestao, 'confirmar', { id: p.id }, empresa.cookie);
  assert.equal((await doCliente(p.id)).situacao, 'confirmado');
  assert.equal((await chamar(equipe, 'agenda', { data: p.horario.data }, rita.cookie)).v.some((x: Pedido) => x.id === p.id), false);
  assert.equal((await registrar(acao(p.id, { tipo: 'situacao', para: 'a_caminho' }))).v.erro, 'NAO_ENCONTRADO');
});
