import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { criarEntrada, type Banco } from './entrada.ts';

const MIN = 60_000;
const celular = '84900000077';
function montar() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./esquema.sql', import.meta.url), 'utf8'));
  const banco: Banco = {
    prepare: (sql) => ({
      bind: (...v) => ({
        first: async <T,>() => (db.prepare(sql).get(...(v as string[])) ?? null) as T | null,
        run: async () => db.prepare(sql).run(...(v as string[])),
      }),
    }),
  };
  const s = { agora: 1_800_000_000_000, enviados: [] as { celular: string; codigo: string }[], falha: false };
  const e = criarEntrada({
    banco, segredo: 'segredo-do-teste', agora: () => s.agora,
    enviar: async (c, texto) => {
      if (s.falha) throw new Error('fora do ar');
      s.enviados.push({ celular: c, codigo: /\d{6}/.exec(texto)![0] });
    },
  });
  return { e, s, db, ultimo: () => s.enviados.at(-1)!.codigo };
}
const recusa = (codigo: string) => (x: unknown) => (x as { codigo?: string }).codigo === codigo;
const outro = (c: string) => (c === '111111' ? '222222' : '111111');

test('cria a conta: código, nome e volta como conta existente', async () => {
  const { e, ultimo } = montar();
  const p = await e.pedirCodigo(celular, 'ip');
  const r = await e.confirmar(p.id, ultimo());
  assert.equal(r.conta.nome, null);
  assert.equal((await e.criarConta(r.sessao, ' Marina ')).nome, 'Marina');
  assert.equal((await e.quem(r.sessao))?.nome, 'Marina');
});
test('quem já tem conta entra direto e mantém o mesmo id', async () => {
  const { e, s, ultimo } = montar();
  const a = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  await e.criarConta(a.sessao, 'Marina');
  s.agora += MIN;
  const b = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  assert.deepEqual([b.conta.id, b.conta.nome], [a.conta.id, 'Marina']);
});
test('conta nova não ganha acesso de gestão, equipe ou parceiro', async () => {
  const { e, ultimo } = montar();
  const r = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  assert.deepEqual(r.conta.vinculos, { gestao: false, equipe: false, parceiroId: null });
});
test('o banco não guarda o código nem a sessão às claras', async () => {
  const { e, db, ultimo } = montar();
  const r = await e.confirmar((await e.pedirCodigo(celular, 'ip-de-alguem')).id, ultimo());
  const tudo = JSON.stringify([db.prepare('SELECT * FROM codigos').all(), db.prepare('SELECT * FROM sessoes').all()]);
  for (const x of [ultimo(), r.sessao, 'ip-de-alguem']) assert.ok(!tudo.includes(`"${x}"`));
});
test('cinco erros travam o código, mesmo com o certo depois', async () => {
  const { e, ultimo } = montar();
  const p = await e.pedirCodigo(celular, 'ip');
  for (let i = 0; i < 5; i++) await assert.rejects(e.confirmar(p.id, outro(ultimo())), recusa('CODIGO_ERRADO'));
  await assert.rejects(e.confirmar(p.id, ultimo()), recusa('MUITAS_TENTATIVAS'));
});
test('código vencido, usado ou de um pedido inventado não entra', async () => {
  const { e, s, ultimo } = montar();
  const p = await e.pedirCodigo(celular, 'ip');
  await e.confirmar(p.id, ultimo());
  await assert.rejects(e.confirmar(p.id, ultimo()), recusa('CODIGO_VENCIDO'));
  s.agora += MIN;
  const q = await e.pedirCodigo(celular, 'ip');
  s.agora += 10 * MIN;
  await assert.rejects(e.confirmar(q.id, ultimo()), recusa('CODIGO_VENCIDO'));
  await assert.rejects(e.confirmar('nada', '123456'), recusa('CODIGO_VENCIDO'));
});
test('pedir um código novo invalida o anterior', async () => {
  const { e, s, ultimo } = montar();
  const p = await e.pedirCodigo(celular, 'ip');
  const antigo = ultimo();
  s.agora += MIN;
  await e.pedirCodigo(celular, 'ip');
  await assert.rejects(e.confirmar(p.id, antigo), recusa('CODIGO_VENCIDO'));
});
test('tocar duas vezes não manda duas mensagens', async () => {
  const { e, s } = montar();
  const p = await e.pedirCodigo(celular, 'ip');
  assert.equal((await e.pedirCodigo(celular, 'ip')).id, p.id);
  assert.equal(s.enviados.length, 1);
});
test('limite de mensagens por celular, por origem e por dia', async () => {
  const a = montar();
  for (let i = 0; i < 5; i++) { await a.e.pedirCodigo(celular, `ip${i}`); a.s.agora += MIN; }
  await assert.rejects(a.e.pedirCodigo(celular, 'ip9'), recusa('MUITAS_TENTATIVAS'));
  const b = montar();
  for (let i = 0; i < 10; i++) await b.e.pedirCodigo(`8490000010${i}`, 'mesma');
  await assert.rejects(b.e.pedirCodigo('84900000200', 'mesma'), recusa('MUITAS_TENTATIVAS'));
  const c = montar();
  for (let i = 0; i < 200; i++) await c.e.pedirCodigo(`84900001${String(i).padStart(3, '0')}`, `ip${i}`);
  await assert.rejects(c.e.pedirCodigo('84900009999', 'nova'), recusa('MUITAS_TENTATIVAS'));
});
test('celular inválido ou de fora do Brasil não gera mensagem', async () => {
  const { e, s } = montar();
  for (const n of ['8432221100', '14155550100', '', 'abc']) await assert.rejects(e.pedirCodigo(n, 'ip'), recusa('CELULAR_INVALIDO'));
  assert.equal(s.enviados.length, 0);
});
test('se a mensagem não sai, avisa e deixa tentar de novo na hora', async () => {
  const { e, s, ultimo } = montar();
  s.falha = true;
  await assert.rejects(e.pedirCodigo(celular, 'ip'), recusa('ENVIO_FALHOU'));
  s.falha = false;
  const p = await e.pedirCodigo(celular, 'ip');
  assert.equal((await e.confirmar(p.id, ultimo())).conta.celular, celular);
});
test('sessão vencida, encerrada ou falsa não faz nada na conta', async () => {
  const { e, s, ultimo } = montar();
  const r = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  await assert.rejects(e.criarConta('falsa', 'Marina'), recusa('CODIGO_VENCIDO'));
  await assert.rejects(e.criarConta(r.sessao, '  '), recusa('NOME_INVALIDO'));
  s.agora += 31 * 24 * 60 * MIN;
  assert.equal(await e.quem(r.sessao), null);
  const q = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  await e.sair(q.sessao);
  assert.equal(await e.quem(q.sessao), null);
});
