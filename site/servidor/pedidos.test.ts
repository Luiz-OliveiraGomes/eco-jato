import assert from 'node:assert/strict';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { test } from 'node:test';
import type { Horario, Pedido } from '@/dominio/tipos';
import * as entrada from '../functions/api/entrada/[acao].ts';
import * as gestao from '../functions/api/gestao/[acao].ts';
import * as rotas from '../functions/api/pedidos/[acao].ts';
import * as retrato from '../functions/api/retrato/[id].ts';
import { abrirEntrada } from './chamada.ts';
import { criarTabelas } from './esquema.ts';
import { lerRascunho } from './ler.ts';
import { criarPedidos, type BancoDePedidos } from './pedidos.ts';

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
const env = { BANCO, SEGREDO_ENTRADA: 'x'.repeat(40), CONTAS_DE_TESTE: '1', GESTAO: '(84) 90000-0001' };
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
const livres = async (pecas: unknown[] = [colchao]): Promise<Horario[]> => (await chamar(rotas, 'dias', { pecas })).v.flatMap((d: { janelas: Horario[] }) => d.janelas);

const marina = await entrar('84900000010', 'Marina'), caio = await entrar('84900000011', 'Caio'), empresa = await entrar('84900000001', 'Gestão');

test('o pedido chega, com o preço calculado no servidor', async () => {
  const [h] = await livres();
  const r = await chamar(rotas, 'enviar', { rascunho: { ...rascunho({ ...h, fim: 9999 }), valor: { tipo: 'definido', centavos: 1 } } }, marina);
  assert.equal(r.status, 200);
  assert.equal(r.v.valor.centavos, 16000);
  assert.deepEqual(r.v.horario, h, 'a janela é a da empresa');
  assert.equal(r.v.numero, 'ECO-1001');
  const { v } = await chamar(gestao, 'lista', {}, empresa);
  assert.equal(v[0].pedido.id, r.v.id);
  assert.equal(v[0].confirmado, true, 'o celular do contato é o confirmado por código');
});

test('mandar de novo o mesmo pedido não cria outro', async () => {
  const r = rascunho((await livres())[0]);
  const [a, b] = [await chamar(rotas, 'enviar', { rascunho: r }, marina), await chamar(rotas, 'enviar', { rascunho: r }, marina)];
  assert.equal(a.v.id, b.v.id);
  const outro = await chamar(rotas, 'enviar', { rascunho: { ...r, contato: { ...r.contato, nome: 'Outra' } } }, marina);
  assert.equal(outro.v.erro, 'PEDIDO_JA_ENVIADO');
  await chamar(rotas, 'cancelar', { id: a.v.id }, marina);
});

test('ninguém envia nem vê pedido sem entrar, e cada um só alcança o seu', async () => {
  const h = (await livres())[0];
  assert.equal((await chamar(rotas, 'enviar', { rascunho: rascunho(h) })).status, 401);
  assert.equal((await chamar(rotas, 'lista', {})).status, 401);
  const dela = (await chamar(rotas, 'lista', {}, marina)).v as Pedido[];
  assert.ok(dela.length);
  assert.deepEqual((await chamar(rotas, 'lista', {}, caio)).v, []);
  for (const [acao, mais] of [['um', {}], ['cancelar', {}], ['aceitar', {}], ['remarcar', { horario: h }], ['ajuda', { assunto: 'valor' }], ['dias-remarcar', {}]] as const)
    assert.equal((await chamar(rotas, acao, { id: dela[0].id, ...mais }, caio)).status, 404, acao);
  // Nem quem descobrisse a chave do envio.
  const r = rascunho(h);
  await chamar(rotas, 'enviar', { rascunho: r }, marina);
  assert.notEqual((await chamar(rotas, 'enviar', { rascunho: r }, caio)).status, 200);
});

test('a área da empresa não existe para cliente', async () => {
  const [p] = (await chamar(rotas, 'lista', {}, marina)).v as Pedido[];
  for (const acao of ['lista', 'confirmar', 'valor', 'cancelar', 'responder', 'avancar', 'receber'])
    assert.equal((await chamar(gestao, acao, { id: p.id, para: 'a_caminho', meio: 'pix' }, marina)).status, 404, acao);
  assert.equal((await chamar(gestao, 'lista', {})).status, 401);
});

test('duas pessoas ao mesmo tempo: só uma leva o horário', async () => {
  const h = (await livres()).at(-1)!;
  const r = await Promise.all([marina, caio, marina, caio].map((c) => chamar(rotas, 'enviar', { rascunho: rascunho(h) }, c)));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409, 409, 409]);
  const numeros = db.prepare('SELECT numero FROM pedidos').all().map((x) => x.numero);
  assert.equal(new Set(numeros).size, numeros.length);
  assert.ok(!(await livres()).some((x) => x.data === h.data && x.inicio === h.inicio));
  const levou = r.find((x) => x.status === 200)!.v as Pedido;
  await chamar(gestao, 'cancelar', { id: levou.id }, empresa);
  assert.ok((await livres()).some((x) => x.data === h.data && x.inicio === h.inicio), 'cancelado, o horário volta');
});

test('recusa o que o site nunca mandaria', async () => {
  const h = (await livres())[0];
  const casos: [object, string][] = [
    [{ horario: { ...h, inicio: 123 } }, 'HORARIO_OCUPADO'], [{ horario: { ...h, data: '2020-01-06' } }, 'HORARIO_OCUPADO'], [{ horario: { ...h, data: '2099-01-05' } }, 'HORARIO_OCUPADO'],
    [{ pecas: [] }, 'PEDIDO_INCOMPLETO'], [{ pecas: [{ ...colchao, tipo: 'constructor' }] }, 'PEDIDO_INCOMPLETO'], [{ pecas: [{ ...colchao, opcoes: { tamanho: 'gigante' } }] }, 'PEDIDO_INCOMPLETO'],
    [{ pecas: [{ ...colchao, quantidade: 0.5 }] }, 'PEDIDO_INCOMPLETO'], [{ pecas: [colchao, colchao] }, 'PEDIDO_INCOMPLETO'], [{ endereco: { ...rascunho(h).endereco, cep: '01310100' } }, 'PEDIDO_INCOMPLETO'],
    [{ contato: { nome: '', celular: '84' } }, 'PEDIDO_INCOMPLETO'], [{ pecas: [{ ...colchao, sinais: ['mancha'], fotos: [{ id: 'foto-de-ninguem' }] }] }, 'PEDIDO_INCOMPLETO'],
  ];
  for (const [mais, erro] of casos) assert.equal((await chamar(rotas, 'enviar', { rascunho: rascunho(h, mais) }, caio)).v.erro, erro, JSON.stringify(mais).slice(0, 80));
  assert.equal((await chamar(rotas, 'lista', {}, marina, { origem: 'https://outro.exemplo' })).status, 403);
  assert.equal((await chamar(rotas, 'inventada', {}, marina)).status, 404);
  assert.equal((await chamar(rotas, 'constructor', {}, marina)).status, 404);
});

test('foto: chega antes do pedido, e só a dona e a empresa a veem', async () => {
  const corpo = `/9j/${'A'.repeat(400)}`, foto = { id: 'foto-1', uri: 'foto:foto-1', em: '' };
  assert.equal((await chamar(rotas, 'foto', { id: 'foto-1', corpo })).status, 401);
  assert.equal((await chamar(rotas, 'foto', { id: 'foto-1', corpo: '<svg onload=alert(1)>' }, caio)).status, 400);
  assert.equal((await chamar(rotas, 'foto', { id: 'foto-1', corpo }, caio)).status, 200);
  const pecas = [{ ...colchao, sinais: ['mancha'], fotos: [foto] }];
  assert.equal((await chamar(rotas, 'enviar', { rascunho: rascunho((await livres())[0], { pecas }) }, marina)).status, 400, 'foto de outra pessoa');
  const p = await chamar(rotas, 'enviar', { rascunho: rascunho((await livres())[0], { pecas }) }, caio);
  assert.equal(p.status, 200);
  assert.equal((await chamar(rotas, 'ver-foto', { id: 'foto-1' }, caio)).v.corpo, corpo);
  assert.equal((await chamar(rotas, 'ver-foto', { id: 'foto-1' }, empresa)).v.corpo, corpo);
  assert.equal((await chamar(rotas, 'ver-foto', { id: 'foto-1' }, marina)).status, 404);
  assert.equal((await chamar(rotas, 'enviar', { rascunho: rascunho((await livres())[0], { pecas }) }, caio)).status, 400, 'a mesma foto não vai em dois pedidos');
  await chamar(rotas, 'cancelar', { id: p.v.id }, caio);
});

test('da confirmação ao pagamento, e o móvel entra em Minha casa', async () => {
  const p = (await chamar(rotas, 'enviar', { rascunho: rascunho((await livres())[0]) }, caio)).v as Pedido;
  assert.equal((await chamar(gestao, 'avancar', { id: p.id, para: 'a_caminho' }, empresa)).status, 400, 'antes de confirmar, não');
  assert.equal((await chamar(gestao, 'confirmar', { id: p.id }, empresa)).v.situacao, 'confirmado');
  assert.equal((await chamar(gestao, 'receber', { id: p.id, meio: 'pix' }, empresa)).status, 400, 'antes de terminar, não');
  for (const para of ['a_caminho', 'no_local', 'em_andamento', 'concluido']) assert.equal((await chamar(gestao, 'avancar', { id: p.id, para }, empresa)).status, 200, para);
  assert.equal((await chamar(rotas, 'um', { id: p.id }, caio)).v.pagamento.estado, 'aguardando');
  await chamar(gestao, 'receber', { id: p.id, meio: 'pix' }, empresa);
  const depois = (await chamar(rotas, 'um', { id: p.id }, caio)).v;
  assert.deepEqual([depois.pedido.situacao, depois.pagamento.estado, depois.pagamento.meio], ['concluido', 'recebida', 'pix']);
  const [m] = (await chamar(rotas, 'moveis', {}, caio)).v;
  await chamar(rotas, 'apelido', { id: m.id, apelido: 'Roubado' }, marina);
  await chamar(rotas, 'apelido', { id: m.id, apelido: 'Cama do quarto' }, caio);
  assert.equal((await chamar(rotas, 'moveis', {}, caio)).v[0].apelido, 'Cama do quarto');
});

test('sem preço na tabela: a empresa manda o valor e o cliente aceita', async () => {
  const puff = { ...colchao, id: 'peca-2', tipo: 'puff', opcoes: { tamanho: 'medio' } };
  const p = (await chamar(rotas, 'enviar', { rascunho: rascunho((await livres([colchao, puff]))[0], { pecas: [colchao, puff] }) }, caio)).v as Pedido;
  assert.equal(p.valor.tipo, 'sob_consulta');
  assert.equal((await chamar(gestao, 'confirmar', { id: p.id }, empresa)).v.erro, 'VALOR_PENDENTE');
  assert.equal((await chamar(gestao, 'valor', { id: p.id, precos: {}, combo: [] }, empresa)).v.erro, 'VALOR_PENDENTE');
  const v = await chamar(gestao, 'valor', { id: p.id, precos: { 'peca-2': 5000 }, combo: ['peca-1', 'peca-2'] }, empresa);
  assert.equal(v.v.valor.centavos, 17850);
  assert.equal((await chamar(rotas, 'aceitar', { id: p.id }, caio)).v.situacao, 'confirmado');
});

test('remarcar troca o horário e libera o antigo', async () => {
  const [a] = await livres();
  const p = (await chamar(rotas, 'enviar', { rascunho: rascunho(a) }, caio)).v as Pedido;
  const outro = (await chamar(rotas, 'dias-remarcar', { id: p.id }, caio)).v.flatMap((d: { janelas: Horario[] }) => d.janelas).at(-1) as Horario;
  assert.deepEqual((await chamar(rotas, 'remarcar', { id: p.id, horario: outro }, caio)).v.horario, outro);
  assert.ok((await livres()).some((x) => x.data === a.data && x.inicio === a.inicio));
  const ajuda = (await chamar(rotas, 'ajuda', { id: p.id, assunto: 'valor', texto: 'Oi' }, caio)).v as Pedido;
  assert.equal((await chamar(gestao, 'responder', { id: p.id, ajuda: ajuda.ajudas[0].id }, empresa)).v.ajudas[0].respondida, true);
});

test('uma conta não enche a agenda', async () => {
  const c = await entrar('84900000012', 'Lia');
  const respostas = [];
  for (let i = 0; i < 6; i++) respostas.push((await chamar(rotas, 'enviar', { rascunho: rascunho((await livres()).at(-1)!) }, c)).v.erro ?? 'ok');
  assert.deepEqual(respostas, ['ok', 'ok', 'ok', 'ok', 'ok', 'MUITOS_PEDIDOS']);
});

test('o dia e a hora são os de Natal, mesmo com o servidor em outro lugar', async () => {
  // Segunda, 4/1/2027, 00h30 em Londres: em Natal ainda é domingo, 21h30.
  const s = criarPedidos({ banco: BANCO, agora: () => Date.UTC(2027, 0, 4, 0, 30), novoId: () => crypto.randomUUID() });
  const pecas = lerRascunho(rascunho({ data: '2027-01-04', inicio: 540, fim: 600 })).pecas;
  const dias = await s.cliente.dias({ bairro: '', cidade: '', pecas });
  assert.equal(dias[0].data, '2027-01-03');
  assert.equal(dias[0].janelas.length, 0);
  // Segunda, 9h em Natal: com duas horas de antecedência, o primeiro horário é 11h.
  const manha = criarPedidos({ banco: BANCO, agora: () => Date.UTC(2027, 0, 11, 12, 0), novoId: () => crypto.randomUUID() });
  assert.equal((await manha.cliente.dias({ bairro: '', cidade: '', pecas }))[0].janelas[0].inicio, 660);
});

test('sem configurar, ou publicado, as contas de teste não entram', async () => {
  assert.equal((await chamar(entrada, 'codigo', { celular: '84900000013' }, '', { env: { ...env, CONTAS_DE_TESTE: undefined } })).status, 503);
  const r = await entrada.onRequestPost({ request: new Request('https://eco.exemplo/api/entrada/codigo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"celular":"84900000013"}' }), env, params: { acao: 'codigo' } } as never);
  assert.equal(r.status, 503);
  assert.equal((await chamar(rotas, 'dias', { pecas: [colchao] }, '', { env: {} })).v.erro, 'SEM_SERVIDOR');
});

const tirol = { bairro: 'Tirol', cidade: 'Natal' };
const ficha = (mais: object = {}) => ({ nome: 'Lia Maresia', celular: '84900000030', sobre: 'Sofás claros.', ...tirol, alcanceKm: 8, especialidades: ['sofa', 'colchao'], dias: [1, 2, 3, 4, 5, 6], inicio: 480, fim: 1080, folgas: [], ...mais });
const janelas = async (acao: string, corpo: object, cookie = ''): Promise<Horario[]> => (await chamar(rotas, acao, corpo, cookie)).v.flatMap((d: { janelas: Horario[] }) => d.janelas);
const tem = (l: Horario[], h: Horario) => l.some((x) => x.data === h.data && x.inicio === h.inicio);
const naLista = async (id: string) => (await chamar(gestao, 'lista', {}, empresa)).v.find((x: { pedido: Pedido }) => x.pedido.id === id);
const nina = await entrar('84900000014', 'Nina'), ravi = await entrar('84900000015', 'Ravi');
let lia = '', davi = '';

test('parceiro: só a empresa cadastra, e o cliente não vê o celular dele', async () => {
  assert.equal((await chamar(rotas, 'tem-parceiro', { ...tirol, pecas: [colchao] })).v.tem, false, 'sem cadastro, a etapa não aparece');
  for (const acao of ['parceiros', 'parceiro-salvar', 'parceiro-pausar', 'parceiro-apagar', 'parceiro-respondeu', 'parceiro-desistiu', 'candidatos', 'chamar', 'nossa-equipe'])
    assert.equal((await chamar(gestao, acao, { ficha: ficha() }, nina)).status, 404, acao);
  for (const ruim of [{ nome: 'L' }, { celular: '84' }, { bairro: 'Copacabana' }, { especialidades: ['nave'] }, { dias: [0] }, { fim: 480 }, { alcanceKm: 9999 }])
    assert.equal((await chamar(gestao, 'parceiro-salvar', { ficha: ficha(ruim) }, empresa)).v.erro, 'CADASTRO_INCOMPLETO', JSON.stringify(ruim));
  lia = (await chamar(gestao, 'parceiro-salvar', { ficha: ficha(), retrato: `/9j/${'A'.repeat(40)}` }, empresa)).v.id;
  assert.equal((await chamar(rotas, 'tem-parceiro', { ...tirol, pecas: [colchao] })).v.tem, true);
  assert.equal((await chamar(rotas, 'tem-parceiro', { bairro: 'Centro', cidade: 'Extremoz', pecas: [colchao] })).v.tem, false, 'cidade fora do mapa');
  const { v } = await chamar(rotas, 'parceiros', { ...tirol, pecas: [colchao] });
  assert.equal(v[0].nome, 'Lia Maresia');
  assert.ok(!JSON.stringify(v).includes('84900000030'));
  const r = await retrato.onRequestGet({ env, params: { id: v[0].foto } });
  assert.equal(r.headers.get('Content-Type'), 'image/jpeg');
  assert.equal((await chamar(gestao, 'parceiros', {}, empresa)).v[0].celular, '84900000030');
});

test('cada parceiro tem a própria agenda, e o horário fica guardado enquanto ele não responde', async () => {
  davi = (await chamar(gestao, 'parceiro-salvar', { ficha: ficha({ nome: 'Davi Coqueiral', celular: '84900000031', bairro: 'Ponta Negra', alcanceKm: 15 }) }, empresa)).v.id;
  const daLia = () => janelas('dias-do-parceiro', { parceiro: lia, pecas: [colchao] });
  const h = (await daLia())[8];
  const p = (await chamar(rotas, 'enviar', { rascunho: rascunho(h), escolha: { parceiroId: lia } }, nina)).v as Pedido;
  assert.equal((await chamar(rotas, 'acompanhar', { id: p.id }, nina)).v.rede.vez, 'parceiro');
  assert.equal((await chamar(rotas, 'acompanhar', { id: p.id }, ravi)).status, 404);
  assert.ok(!tem(await daLia(), h), 'guardado para a Nina');
  assert.ok(tem(await janelas('dias-do-parceiro', { parceiro: davi, pecas: [colchao] }), h), 'o Davi continua livre');
  assert.ok(tem(await janelas('dias', { ...tirol, pecas: [colchao] }), h), 'e a Eco Jato pode mandar o Davi');
  assert.equal((await chamar(rotas, 'enviar', { rascunho: rascunho(h), escolha: { parceiroId: lia } }, ravi)).v.erro, 'HORARIO_OCUPADO');
  const x = await naLista(p.id);
  assert.deepEqual([x.rede.vez, x.rede.parceiro.nome, x.rede.parceiro.celular], ['parceiro', 'Lia Maresia', '84900000030']);

  assert.equal((await chamar(gestao, 'parceiro-respondeu', { id: p.id, sim: true }, empresa)).status, 200);
  assert.equal((await naLista(p.id)).pedido.situacao, 'confirmado', 'nome escolhido pelo cliente: já confirma');
  // O cliente pede outro horário: vale o antigo até a resposta.
  const outro = (await janelas('dias-remarcar', { id: p.id }, nina)).at(-1)!;
  await chamar(rotas, 'remarcar', { id: p.id, horario: outro }, nina);
  assert.deepEqual((await naLista(p.id)).pedido.horario, h);
  assert.deepEqual((await naLista(p.id)).rede.mudanca, outro);
  await chamar(gestao, 'parceiro-respondeu', { id: p.id, sim: true }, empresa);
  assert.deepEqual((await naLista(p.id)).pedido.horario, outro);

  for (const para of ['a_caminho', 'no_local', 'em_andamento', 'concluido']) assert.equal((await chamar(gestao, 'avancar', { id: p.id, para }, empresa)).status, 200, para);
  await chamar(rotas, 'avaliar', { id: p.id, nota: 5, marcas: ['Pontual'], texto: 'Ótimo' }, nina);
  assert.equal((await chamar(rotas, 'avaliar', { id: p.id, nota: 1 }, nina)).status, 400, 'uma nota só');
  const [q] = (await chamar(rotas, 'parceiros', { ...tirol, pecas: [colchao] })).v;
  assert.deepEqual([q.servicos, q.resumo], [1, { soma: 5, total: 1 }]);
});

test('a Eco Jato escolhe: chama um, depois outro, e por fim a própria equipe', async () => {
  const h = (await janelas('dias', { ...tirol, pecas: [colchao] }))[12];
  const p = (await chamar(rotas, 'enviar', { rascunho: rascunho(h) }, ravi)).v as Pedido;
  const primeiro = (await naLista(p.id)).rede.parceiro.id;
  await chamar(gestao, 'parceiro-respondeu', { id: p.id, sim: true }, empresa);
  assert.equal((await naLista(p.id)).rede.vez, 'cliente_aprovar');
  await chamar(rotas, 'aprovar', { id: p.id, sim: false }, ravi);
  const segundo = (await naLista(p.id)).rede.parceiro.id;
  assert.notEqual(segundo, primeiro);
  await chamar(gestao, 'parceiro-respondeu', { id: p.id, sim: false }, empresa);
  assert.equal((await naLista(p.id)).rede.vez, 'gestao_distribuir');
  assert.deepEqual((await chamar(gestao, 'candidatos', { id: p.id }, empresa)).v, []);
  assert.equal((await chamar(gestao, 'nossa-equipe', { id: p.id }, empresa)).status, 200);
  assert.equal((await naLista(p.id)).rede, null);
  assert.equal((await chamar(gestao, 'confirmar', { id: p.id }, empresa)).v.situacao, 'confirmado');
});

test('desistência, prazo vencido, pausa, folga e exclusão', async () => {
  const daLia = () => janelas('dias-do-parceiro', { parceiro: lia, pecas: [colchao] });
  const h = (await daLia())[3];
  const p = (await chamar(rotas, 'enviar', { rascunho: rascunho(h), escolha: { parceiroId: lia } }, nina)).v as Pedido;
  await chamar(gestao, 'parceiro-respondeu', { id: p.id, sim: true }, empresa);
  await chamar(gestao, 'parceiro-desistiu', { id: p.id }, empresa);
  assert.equal((await chamar(rotas, 'acompanhar', { id: p.id }, nina)).v.rede.vez, 'cliente_escolher');
  assert.equal((await chamar(rotas, 'trocar', { id: p.id, escolha: { parceiroId: davi }, horario: h }, nina)).status, 200);
  assert.equal((await naLista(p.id)).rede.parceiro.id, davi);
  // Um dia depois, sem resposta, o convite cai e o horário do Davi volta.
  const amanha = criarPedidos({ banco: BANCO, agora: () => Date.now() + 25 * 3_600_000, novoId: () => crypto.randomUUID() });
  const eu = db.prepare('SELECT conta FROM pedidos WHERE id = ?').get(p.id)!.conta as string;
  assert.equal((await amanha.cliente.acompanhar(eu, p.id))!.vez, 'cliente_escolher');

  const folga = (await daLia())[0].data;
  await chamar(gestao, 'parceiro-salvar', { id: lia, ficha: ficha({ folgas: [folga] }) }, empresa);
  assert.ok(!(await daLia()).some((x) => x.data === folga));
  assert.equal((await chamar(gestao, 'parceiros', {}, empresa)).v[0].parceiro.servicos, 1, 'editar não apaga o histórico');
  assert.equal((await chamar(gestao, 'parceiro-apagar', { id: lia }, empresa)).status, 400, 'quem já apareceu em pedido não some');
  await chamar(gestao, 'parceiro-pausar', { id: lia, pausado: true }, empresa);
  assert.equal((await chamar(rotas, 'enviar', { rascunho: rascunho((await daLia())[0]), escolha: { parceiroId: lia } }, nina)).v.erro, 'PARCEIRO_INDISPONIVEL');
  const novo = (await chamar(gestao, 'parceiro-salvar', { ficha: ficha({ nome: 'Errado' }) }, empresa)).v.id;
  assert.equal((await chamar(gestao, 'parceiro-apagar', { id: novo }, empresa)).status, 200);
  assert.ok(!(await chamar(gestao, 'parceiros', {}, empresa)).v.some((x: { parceiro: { id: string } }) => x.parceiro.id === novo));
});

test('duas pessoas chamando o mesmo parceiro ao mesmo tempo: só uma leva', async () => {
  const h = (await janelas('dias-do-parceiro', { parceiro: davi, pecas: [colchao] })).at(-2)!;
  const r = await Promise.all([nina, ravi].map((c) => chamar(rotas, 'enviar', { rascunho: rascunho(h), escolha: { parceiroId: davi } }, c)));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
});

test('sem preço na tabela também dá para escolher quem vai: o aceite do valor confirma tudo', async () => {
  const pecas = [{ ...colchao, id: 'sofa-4', tipo: 'sofa', opcoes: { modelo: 'fixo', lugares: '4', tecido: 'couro' } }], c = await entrar('84900000016', 'Bia');
  assert.equal((await chamar(rotas, 'tem-parceiro', { ...tirol, pecas })).v.tem, true);
  for (const escolha of [{ parceiroId: davi }, {}]) {
    const h = (await janelas(escolha.parceiroId ? 'dias-do-parceiro' : 'dias', { ...tirol, parceiro: davi, pecas }))[5];
    const p = (await chamar(rotas, 'enviar', { rascunho: rascunho(h, { pecas }), escolha }, c)).v as Pedido;
    assert.equal(p.valor.tipo, 'sob_consulta');
    const valor = () => chamar(gestao, 'valor', { id: p.id, precos: { 'sofa-4': 26000 }, combo: [] }, empresa);
    assert.equal((await valor()).status, 400, 'primeiro a resposta de quem vai');
    await chamar(gestao, 'parceiro-respondeu', { id: p.id, sim: true }, empresa);
    assert.deepEqual([(await naLista(p.id)).pedido.situacao, (await naLista(p.id)).rede.vez], ['enviado', 'gestao_confirmar']);
    assert.equal((await chamar(gestao, 'confirmar', { id: p.id }, empresa)).v.erro, 'VALOR_PENDENTE');
    assert.equal((await valor()).v.situacao, 'orcamento_enviado');
    assert.equal((await chamar(rotas, 'aceitar', { id: p.id }, c)).v.situacao, 'confirmado');
    assert.equal((await naLista(p.id)).rede.vez, 'confirmado');
    for (const para of ['a_caminho', 'no_local', 'em_andamento', 'concluido']) assert.equal((await chamar(gestao, 'avancar', { id: p.id, para }, empresa)).status, 200, para);
  }
});

test('divisão: 75% do preço cheio ao parceiro, desconto do combo por conta da empresa, e só ela vê', async () => {
  const c = await entrar('84900000017', 'Caio'), sofa = { ...colchao, id: 'sofa-2', tipo: 'sofa', opcoes: { modelo: 'fixo', lugares: '2', tecido: 'couro' } };
  const mandar = async (pecas: object[]) => {
    const h = (await janelas('dias-do-parceiro', { parceiro: davi, pecas }))[9];
    return (await chamar(rotas, 'enviar', { rascunho: rascunho(h, { pecas }), escolha: { parceiroId: davi } }, c)).v as Pedido;
  };
  const so = await mandar([colchao]);
  assert.deepEqual((await naLista(so.id)).rede.divisao, { parceiro: 12000, empresa: 4000 });
  const combo = await mandar([colchao, sofa]);
  assert.equal(combo.valor.tipo === 'definido' && combo.valor.centavos, 27200);
  assert.deepEqual((await naLista(combo.id)).rede.divisao, { parceiro: 24000, empresa: 3200 });
  await chamar(gestao, 'parceiro-respondeu', { id: combo.id, sim: true }, empresa);
  assert.deepEqual((await naLista(combo.id)).rede.divisao, { parceiro: 24000, empresa: 3200 }, 'depois do sim é a mesma');
  const semPreco = await mandar([{ ...sofa, opcoes: { ...sofa.opcoes, lugares: '4' } }]);
  assert.equal((await naLista(semPreco.id)).rede.divisao, null);
  await chamar(gestao, 'parceiro-respondeu', { id: semPreco.id, sim: true }, empresa);
  await chamar(gestao, 'valor', { id: semPreco.id, precos: { 'sofa-2': 26000 }, combo: [] }, empresa);
  assert.deepEqual((await naLista(semPreco.id)).rede.divisao, { parceiro: 19500, empresa: 6500 });
  for (const acao of ['acompanhar', 'lista', 'um']) assert.doesNotMatch(JSON.stringify((await chamar(rotas, acao, { id: combo.id }, c)).v), /comissao|repasse|divisao|condicoes/, acao);
});

test('abaixo de R$ 120 vai a nossa equipe, mesmo com parceiro escolhido; a partir de R$ 120 vai a rede', async () => {
  const c = await entrar('84900000018', 'Rita'), cadeiras = (quantidade: number) => [{ ...colchao, tipo: 'cadeira', opcoes: {}, quantidade }];
  const solteiro = [{ ...colchao, opcoes: { ...colchao.opcoes, tamanho: 'solteiro' } }];
  const geral = (await chamar(gestao, 'parceiro-salvar', { ficha: ficha({ nome: 'Iara Falésia', celular: '84900000032', especialidades: ['cadeira', 'colchao'] }) }, empresa)).v.id;
  const temRede = async (pecas: object[]) => (await chamar(rotas, 'tem-parceiro', { ...tirol, pecas })).v.tem;
  assert.deepEqual([await temRede(cadeiras(3)), await temRede(cadeiras(4)), await temRede(solteiro)], [false, true, true], 'R$ 105, R$ 140 e R$ 120');
  for (const escolha of [{ parceiroId: geral }, {}]) {
    const h = (await janelas('dias', { ...tirol, pecas: cadeiras(3) }))[4];
    const p = (await chamar(rotas, 'enviar', { rascunho: rascunho(h, { pecas: cadeiras(3) }), escolha }, c)).v as Pedido;
    assert.equal(p.valor.tipo === 'definido' && p.valor.centavos, 10500);
    assert.equal((await naLista(p.id)).rede, null);
    assert.equal((await chamar(gestao, 'confirmar', { id: p.id }, empresa)).v.situacao, 'confirmado');
  }
  const h = (await janelas('dias-do-parceiro', { parceiro: geral, pecas: solteiro }))[4];
  const p = (await chamar(rotas, 'enviar', { rascunho: rascunho(h, { pecas: solteiro }), escolha: { parceiroId: geral } }, c)).v as Pedido;
  assert.equal((await naLista(p.id)).rede.parceiro.nome, 'Iara Falésia');
});

test('quem entrou pelo Google só envia o pedido depois de confirmar o celular', async () => {
  const e = abrirEntrada(env as never, new URL(site))!;
  const g = `eco=${await e.abrirSessao(await e.entrarPelaRede('google', { sub: 'g1', nome: 'Rosa' }))}`;
  const [h] = await livres();
  const r = await chamar(rotas, 'enviar', { rascunho: rascunho(h) }, g);
  assert.deepEqual([r.status, r.v.erro], [403, 'CELULAR_NAO_CONFIRMADO']);
  const c = await chamar(entrada, 'codigo', { celular: '84900000055' });
  const { cookie, v } = await chamar(entrada, 'confirmar', { id: c.v.id, codigo: '123456' }, g);
  assert.deepEqual([v.nome, v.celular], ['Rosa', '84900000055']);
  assert.equal((await chamar(rotas, 'enviar', { rascunho: rascunho(h) }, cookie)).status, 200);
});
