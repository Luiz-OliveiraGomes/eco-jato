import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, test } from 'node:test';
import * as rotas from '../functions/api/entrada/[acao].ts';
import type { Banco } from './entrada.ts';
import { desafioDe } from './social.ts';

const db = new DatabaseSync(':memory:');
const BANCO: Banco = {
  prepare: (sql) => ({
    bind: (...v) => ({
      first: async <T,>() => (db.prepare(sql).get(...(v as string[])) ?? null) as T | null,
      run: async () => db.prepare(sql).run(...(v as string[])),
    }),
  }),
};
const env = { BANCO, SEGREDO_ENTRADA: 'x'.repeat(40), GOOGLE_ID: 'G', GOOGLE_SEGREDO: 's' };
const site = 'https://eco.exemplo';
const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });

const abrir = (caminho: string, cookie = '', ambiente = env, origem = site) =>
  rotas.onRequestGet({ request: new Request(`${origem}/api/entrada/${caminho}`, { headers: { Cookie: cookie } }), env: ambiente, params: { acao: caminho.split('?')[0] } } as never);
const mandar = (acao: string, corpo: object, cookie = '') =>
  rotas.onRequestPost({ request: new Request(`${site}/api/entrada/${acao}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: site, Cookie: cookie }, body: JSON.stringify(corpo) }), env, params: { acao } } as never);
const para = (r: Response) => r.headers.get('Location')!;
const cookies = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).filter((c) => !c.endsWith('=')).join('; ');
/** O Google de mentira devolve um documento para a ida que recebeu. */
const google = (ida: string, sub = '7', name = 'Marina') => {
  const doc = { aud: 'G', iss: 'https://accounts.google.com', nonce: new URL(ida).searchParams.get('nonce'), exp: Date.now() / 1000 + 600, sub, name };
  globalThis.fetch = (async () => Response.json({ id_token: `a.${Buffer.from(JSON.stringify(doc)).toString('base64url')}.c` })) as typeof fetch;
};
const estadoDe = (ida: string) => new URL(ida).searchParams.get('state');

test('site: vai ao Google, volta com a sessão e o servidor reconhece a pessoa', async () => {
  const ida = await abrir(`ir-google?para=${encodeURIComponent(`${site}/entrar?volta=%2Fagendar`)}`);
  assert.equal(ida.status, 302);
  assert.ok(para(ida).startsWith('https://accounts.google.com/'));
  google(para(ida));
  const volta = await abrir(`volta-google?code=c&state=${estadoDe(para(ida))}`, cookies(ida));
  assert.equal(para(volta), `${site}/entrar?volta=%2Fagendar&rede=entrou`);
  const eu = await mandar('eu', {}, cookies(volta));
  assert.equal(eu.status, 200);
  assert.equal((await eu.json()).nome, 'Marina');
});

test('app: volta com um bilhete, e só o verificador certo o troca', async () => {
  const verificador = 'v'.repeat(64);
  const ida = await abrir(`ir-google?${new URLSearchParams({ para: 'ecojato://entrar', desafio: await desafioDe(verificador) })}`);
  google(para(ida), '8', 'Lia');
  const volta = await abrir(`volta-google?code=c&state=${estadoDe(para(ida))}`, cookies(ida));
  const bilhete = new URL(para(volta)).searchParams.get('bilhete')!;
  assert.ok(para(volta).startsWith('ecojato://entrar?bilhete='));
  assert.equal(cookies(volta), '', 'o navegador não fica com a sessão do app');
  const r = await mandar('bilhete', { bilhete, verificador });
  assert.equal((await r.json()).nome, 'Lia');
  assert.equal((await mandar('bilhete', { bilhete, verificador })).status, 400);
});

test('não leva a pessoa para fora do site nem para o app sem desafio', async () => {
  for (const fora of ['https://outro.exemplo/entrar', 'javascript:alert(1)', 'ecojato://entrar', 'exp://192.168.0.2/--/entrar', '//outro.exemplo', 'http://eco.exemplo/entrar'])
    assert.equal(para(await abrir(`ir-google?para=${encodeURIComponent(fora)}`)), `${site}/entrar?rede=recusou`, fora);
});

test('volta sem o cookie de quem começou não entra', async () => {
  const ida = await abrir(`ir-google?para=${encodeURIComponent(`${site}/entrar`)}`);
  google(para(ida));
  const volta = await abrir(`volta-google?code=c&state=${estadoDe(para(ida))}`);
  assert.equal(para(volta), `${site}/entrar?rede=recusou`);
  assert.equal(cookies(volta), '');
});

test('quem desiste volta para a tela de onde saiu', async () => {
  const ida = await abrir(`ir-google?para=${encodeURIComponent(`${site}/entrar?volta=%2Fcasa`)}`);
  const volta = await abrir(`volta-google?error=access_denied&state=${estadoDe(para(ida))}`, cookies(ida));
  assert.equal(para(volta), `${site}/entrar?volta=%2Fcasa&rede=recusou`);
});

test('só lista as redes configuradas, e a que falta não abre', async () => {
  assert.deepEqual(await (await mandar('formas', {})).json(), { redes: ['google'] });
  assert.equal(para(await abrir(`ir-apple?para=${site}/entrar`)), `${site}/entrar?rede=recusou`);
  assert.equal((await mandar('eu', {})).status, 401);
});
