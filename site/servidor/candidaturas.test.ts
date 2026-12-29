import assert from 'node:assert/strict';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { test } from 'node:test';
import { conferencias, cpfValido } from '@/parceiros/dominio/candidatura';
import * as entrada from '../functions/api/entrada/[acao].ts';
import * as gestao from '../functions/api/gestao/[acao].ts';
import * as pedidos from '../functions/api/pedidos/[acao].ts';
import * as parceiro from '../functions/api/parceiro/[acao].ts';
import { criarTabelas } from './esquema.ts';
import type { BancoDePedidos } from './pedidos.ts';

const db = new DatabaseSync(':memory:');
type Pronto = { st: StatementSync; v: string[] };
const BANCO = {
  prepare: (sql: string) => ({ bind: (...v: unknown[]) => { const st = () => db.prepare(sql), a = v as string[]; return { get st() { return st(); }, v: a, first: async () => st().get(...a) ?? null, run: async () => st().run(...a) }; } }),
  batch: async (c: unknown[]) => {
    db.exec('BEGIN');
    try { const r = (c as Pronto[]).map(({ st, v }) => (st.columns().length ? { results: st.all(...v) } : (st.run(...v), { results: [] }))); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  },
} as unknown as BancoDePedidos;
await criarTabelas(BANCO);

const site = 'http://localhost:8788', env = { BANCO, SEGREDO_ENTRADA: 'x'.repeat(40), CONTAS_DE_TESTE: '1', GESTAO: '84900000001,84900000002' };
type Rota = { onRequestPost: (c: never) => Promise<Response> };
const chamar = async (rota: Rota, acao: string, corpo: unknown, cookie = '') => {
  const r = await rota.onRequestPost({ request: new Request(`${site}/api/x/${acao}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: site, Cookie: cookie }, body: JSON.stringify(corpo) }), env, params: { acao } } as never);
  return { status: r.status, cookie: r.headers.getSetCookie()[0]?.split(';')[0] ?? '', v: await r.json() };
};
async function entrar(celular: string, nome: string) {
  const p = await chamar(entrada, 'codigo', { celular }), { cookie, v } = await chamar(entrada, 'confirmar', { id: p.v.id, codigo: '123456' });
  if (!v.nome) await chamar(entrada, 'conta', { nome }, cookie);
  return cookie;
}
const dono = await entrar('84900000001', 'Dono Um'), socio = await entrar('84900000002', 'Dono Dois');
const ana = await entrar('84900000020', 'Ana'), beto = await entrar('84900000021', 'Beto'), caio = await entrar('84900000022', 'Caio');
const dados = (celular: string, mais: object = {}) => ({
  nome: 'Ana Souza', sobre: 'Limpo sofás.', celular, bairro: 'Tirol', cidade: 'Natal', alcanceKm: 10, especialidades: ['sofa', 'colchao'], dias: [1, 2, 3], inicio: 480, fim: 1080,
  nomeCompleto: 'Ana Maria de Souza', cpf: '529.982.247-25', experiencia: 'ate3', referencias: '', equipamentos: ['extratora', 'aspirador'], ...mais,
});
const tipos = ['rosto', 'documento_frente', 'documento_verso', 'selfie', 'trabalho', 'trabalho', 'equipamento'];
const mandarFotos = async (quem: string, nome: string, quais = tipos) => {
  const ids = quais.map((_, i) => `prova-${nome}-${String(i).padStart(4, '0')}`);
  for (const [i, tipo] of quais.entries()) assert.equal((await chamar(parceiro, 'prova', { id: ids[i], tipo, corpo: '/9j/AAAA' }, quem)).status, 200);
  return ids;
};
const enviar = (quem: string, provas: string[], d: object, aceite = true) => chamar(parceiro, 'enviar', { dados: d, provas, aceite }, quem);
const lista = async () => (await chamar(gestao, 'candidaturas', {}, dono)).v;
const decidir = (quem: string, c: { id: string; versao: number }, para: string, mais: object = {}) => chamar(gestao, 'candidatura-decidir', { id: c.id, versao: c.versao, para, ...mais }, quem);
const guardadas = (tipo: string) => (db.prepare('SELECT COUNT(*) AS n FROM provas WHERE tipo = ?').get(tipo) as { n: number }).n;
const colchao = { id: 'peca-1', tipo: 'colchao', opcoes: { tamanho: 'casal', cabeceira: 'nao' }, quantidade: 1, sinais: [], fotos: [], semFoto: null, descricao: '', movelId: null };
const livres = async () => (await chamar(pedidos, 'dias', { pecas: [colchao] })).v.flatMap((d: { janelas: object[] }) => d.janelas);
const tudo = conferencias.map((c) => c.valor);

test('o CPF é conferido pela conta dos dois últimos números', () => {
  assert.ok(cpfValido('52998224725'));
  for (const v of ['52998224724', '11111111111', '5299822472', '']) assert.equal(cpfValido(v), false, v);
});

test('sem documento, selfie, trabalhos ou aceite o cadastro não entra', async () => {
  const ids = await mandarFotos(ana, 'ana');
  for (const falta of [1, 2, 3, 5, 6]) assert.notEqual((await enviar(ana, ids.filter((_, i) => i !== falta), dados('84900000020'))).status, 200, tipos[falta]);
  assert.notEqual((await enviar(ana, ids, dados('84900000020'), false)).status, 200, 'aceite');
  for (const errado of [{ cpf: '11111111111' }, { equipamentos: [] }, { nomeCompleto: 'Ana' }, { experiencia: 'x' }]) assert.notEqual((await enviar(ana, ids, dados('84900000020', errado))).status, 200, JSON.stringify(errado));
  assert.notEqual((await enviar(beto, ids, dados('84900000021'))).status, 200, 'foto de outra pessoa');
  const r = await enviar(ana, ids, dados('84900000020'));
  assert.equal(r.status, 200);
  assert.equal(r.v.cadastro.situacao, 'em_analise');
  assert.notEqual((await enviar(ana, ids, dados('84900000020'))).status, 200, 'em análise não muda');
});

test('só os donos veem a lista, as fotos e decidem', async () => {
  const [c] = await lista();
  assert.equal(c.celularConfirmado, true);
  for (const quem of [ana, beto, '']) {
    assert.notEqual((await chamar(gestao, 'candidaturas', {}, quem)).status, 200);
    assert.notEqual((await chamar(gestao, 'candidatura-foto', { id: c.provas[0].id }, quem)).status, 200);
    assert.notEqual((await decidir(quem, c, 'aprovado', { conferido: tudo })).status, 200);
  }
  assert.equal((await chamar(gestao, 'candidatura-foto', { id: c.provas[0].id }, socio)).v.corpo, '/9j/AAAA');
});

test('ajuste volta para a pessoa e só vale a decisão sobre o último envio', async () => {
  const [c] = await lista();
  assert.notEqual((await decidir(dono, c, 'ajustes')).status, 200, 'precisa de motivo');
  assert.equal((await decidir(dono, c, 'ajustes', { motivo: 'A foto do verso está escura.' })).status, 200);
  const meu = (await chamar(parceiro, 'cadastro', {}, ana)).v.cadastro;
  assert.equal(meu.motivo, 'A foto do verso está escura.');
  assert.equal(meu.dados.cpf, '52998224725');
  const ids = await mandarFotos(ana, 'ana2');
  assert.equal((await enviar(ana, ids, dados('84900000020'))).v.cadastro.versao, 2);
  assert.equal(guardadas('selfie'), 1, 'as fotos antigas saem');
  assert.notEqual((await decidir(dono, c, 'aprovado', { conferido: tudo })).status, 200, 'olhou a versão antiga');
});

test('aprovar pede a conferência, cria um parceiro só e apaga documento e selfie', async () => {
  const [c] = await lista();
  assert.notEqual((await decidir(dono, c, 'aprovado', { conferido: tudo.slice(1) })).status, 200);
  const r = await Promise.all([decidir(dono, c, 'aprovado', { conferido: tudo }), decidir(socio, c, 'aprovado', { conferido: tudo })]);
  assert.equal(r.filter((x) => x.status === 200).length, 1);
  const [d] = await lista();
  assert.equal(d.situacao, 'aprovado');
  assert.equal((await chamar(parceiro, 'inicio', {}, ana)).v.eu.nome, 'Ana Souza', 'a conta aprovada abre os pedidos dela');
  assert.equal((await chamar(parceiro, 'inicio', {}, beto)).status, 404);
  assert.match(d.decisao.por, /^Dono (Um|Dois)$/);
  assert.deepEqual([...new Set(d.provas.map((p: { tipo: string }) => p.tipo))], ['trabalho', 'equipamento']);
  assert.equal(guardadas('documento_frente') + guardadas('documento_verso') + guardadas('selfie'), 0);
  const { v } = await chamar(gestao, 'parceiros', {}, dono);
  assert.equal(JSON.stringify(v).split('Ana Souza').length - 1, 1);
});

test('CPF repetido é avisado à empresa; recusar apaga as fotos e o CPF', async () => {
  const r = await enviar(beto, await mandarFotos(beto, 'beto'), dados('84900000029', { nome: 'Beto Lima', nomeCompleto: 'Beto Lima Reis' }));
  assert.equal(r.status, 200);
  assert.equal(r.v.cadastro.cpfRepetido, undefined, 'a pessoa não fica sabendo do CPF de outra');
  const c = (await lista()).find((x: { dados: { nome: string } }) => x.dados.nome === 'Beto Lima');
  assert.equal(c.cpfRepetido, true);
  assert.equal(c.celularConfirmado, false);
  assert.equal((await decidir(socio, c, 'recusado', { motivo: 'O documento é de outra pessoa.' })).status, 200);
  const d = (await lista()).find((x: { id: string }) => x.id === c.id);
  assert.equal(d.dados.cpf, '');
  assert.equal(d.provas.length, 0);
  assert.equal(guardadas('trabalho'), 2, 'só as da Ana');
  assert.notEqual((await enviar(beto, ['prova-beto-0000'], dados('84900000021'))).status, 200);
});

test('quem pede para sair aparece para os donos e sai por inteiro, sem apagar as contas da empresa', async () => {
  const [d] = await livres();
  const enviado = await chamar(pedidos, 'enviar', { rascunho: { chave: 'chave-de-saida-000001', pecas: [colchao], horario: d, envio: 'nenhum', endereco: { cep: '59020100', rua: 'Rua do Teste', numero: '10', complemento: '', bairro: 'Tirol', cidade: 'Natal' }, contato: { nome: 'Caio', celular: '84900000022' } } }, caio);
  assert.equal(enviado.status, 200);
  for (const quem of [caio, ana]) assert.equal((await chamar(entrada, 'exclusao', {}, quem)).status, 200);
  const pediram = (await chamar(gestao, 'exclusoes', {}, dono)).v as { id: string; nome: string; visitasAbertas: number; parceiro: { nome: string } | null }[];
  assert.deepEqual(pediram.map((x) => x.nome).sort(), ['Ana', 'Caio']);
  assert.notEqual((await chamar(gestao, 'exclusoes', {}, caio)).status, 200);
  const doCaio = pediram.find((x) => x.nome === 'Caio')!, daAna = pediram.find((x) => x.nome === 'Ana')!;
  assert.equal(doCaio.visitasAbertas, 1);
  assert.equal(daAna.parceiro?.nome, 'Ana Souza');
  assert.notEqual((await chamar(gestao, 'excluir', { id: doCaio.id }, dono)).status, 200, 'com visita marcada não sai');
  assert.notEqual((await chamar(gestao, 'excluir', { id: daAna.id }, caio)).status, 200, 'só os donos');
  await chamar(pedidos, 'cancelar', { id: enviado.v.id }, caio);
  for (const x of [doCaio, daAna]) assert.equal((await chamar(gestao, 'excluir', { id: x.id }, dono)).status, 200, x.nome);
  assert.deepEqual((await chamar(gestao, 'exclusoes', {}, dono)).v, []);
  const tudo = JSON.stringify(['pedidos', 'contas', 'candidaturas', 'parceiros', 'provas'].map((t) => db.prepare(`SELECT * FROM ${t}`).all()));
  for (const dado of ['Rua do Teste', '84900000022', '84900000020', 'Ana Maria de Souza', '52998224725', 'Caio']) assert.ok(!tudo.includes(dado), dado);
  const [p] = (await chamar(gestao, 'lista', {}, dono)).v;
  assert.equal(p.pedido.valor.centavos, 16000);
  assert.equal(p.pedido.endereco.bairro, 'Tirol');
  assert.notEqual((await chamar(parceiro, 'cadastro', {}, ana)).status, 200, 'a sessão acabou');
});
test('quem desiste de sair continua com a conta; sem pedir, ninguém é excluído', async () => {
  const duda = await entrar('84900000023', 'Duda');
  const id = (db.prepare('SELECT id FROM contas WHERE nome = ?').get('Duda') as { id: string }).id;
  assert.notEqual((await chamar(gestao, 'excluir', { id }, dono)).status, 200);
  await chamar(entrada, 'exclusao', {}, duda);
  assert.equal((await chamar(gestao, 'manter', { id }, dono)).status, 200);
  assert.deepEqual((await chamar(gestao, 'exclusoes', {}, dono)).v, []);
  assert.notEqual((await chamar(gestao, 'excluir', { id }, dono)).status, 200);
});

test('foto que não é JPEG ou de tipo desconhecido não entra', async () => {
  for (const x of [{ tipo: 'selfie', corpo: 'PHN2Zz4=' }, { tipo: 'outra', corpo: '/9j/AAAA' }]) assert.notEqual((await chamar(parceiro, 'prova', { id: 'prova-caio-0001', ...x }, caio)).status, 200);
});
