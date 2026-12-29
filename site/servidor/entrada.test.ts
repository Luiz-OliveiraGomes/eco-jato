import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { abrirEntrada, canalDe, mandaCodigo } from './chamada.ts';
import { criarEntrada, type Banco } from './entrada.ts';
import { criarTabelas } from './esquema.ts';
import { codigoPeloWhatsapp, smsPelaTwilio, smsPeloTextbee } from './sms.ts';
import { conexaoCom, desafioDe } from './social.ts';

const MIN = 60_000;
const celular = '84900000077';
async function montar(reservado?: (celular: string) => boolean) {
  const db = new DatabaseSync(':memory:');
  const banco: Banco = {
    prepare: (sql) => ({
      bind: (...v) => ({
        first: async <T,>() => (db.prepare(sql).get(...(v as string[])) ?? null) as T | null,
        run: async () => db.prepare(sql).run(...(v as string[])),
      }),
    }),
  };
  await criarTabelas(banco);
  const s = { agora: 1_800_000_000_000, enviados: [] as { celular: string; codigo: string }[], falha: false };
  const e = criarEntrada({
    banco, segredo: 'segredo-do-teste', agora: () => s.agora, reservado,
    sms: {
      enviar: async (c) => {
        if (s.falha) throw new Error('fora do ar');
        s.enviados.push({ celular: c, codigo: String(300000 + s.enviados.length) });
      },
      conferir: async (c, codigo) => (s.enviados.findLast((x) => x.celular === c)?.codigo === codigo ? 'certo' : 'errado'),
    },
  });
  return { e, s, db, banco, ultimo: () => s.enviados.at(-1)!.codigo };
}
const recusa = (codigo: string) => (x: unknown) => (x as { codigo?: string }).codigo === codigo;
const outro = (c: string) => (c === '111111' ? '222222' : '111111');

test('cria a conta: código, nome e volta como conta existente', async () => {
  const { e, ultimo } = await montar();
  const p = await e.pedirCodigo(celular, 'ip');
  const r = await e.confirmar(p.id, ultimo());
  assert.equal(r.conta.nome, null);
  assert.equal((await e.criarConta(r.sessao, ' Marina ')).nome, 'Marina');
  assert.equal((await e.quem(r.sessao))?.nome, 'Marina');
});
test('quem já tem conta entra direto e mantém o mesmo id', async () => {
  const { e, s, ultimo } = await montar();
  const a = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  await e.criarConta(a.sessao, 'Marina');
  s.agora += MIN;
  const b = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  assert.deepEqual([b.conta.id, b.conta.nome], [a.conta.id, 'Marina']);
});
test('conta nova não ganha acesso de gestão, equipe ou parceiro', async () => {
  const { e, ultimo } = await montar();
  const r = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  assert.deepEqual(r.conta.vinculos, { gestao: false, equipe: false, parceiroId: null });
});
test('o banco não guarda o código nem a sessão às claras', async () => {
  const { e, db, ultimo } = await montar();
  const r = await e.confirmar((await e.pedirCodigo(celular, 'ip-de-alguem')).id, ultimo());
  const tudo = JSON.stringify([db.prepare('SELECT * FROM codigos').all(), db.prepare('SELECT * FROM sessoes').all()]);
  for (const x of [ultimo(), r.sessao, 'ip-de-alguem']) assert.ok(!tudo.includes(`"${x}"`));
});
test('cinco erros travam o código, mesmo com o certo depois', async () => {
  const { e, ultimo } = await montar();
  const p = await e.pedirCodigo(celular, 'ip');
  for (let i = 0; i < 5; i++) await assert.rejects(e.confirmar(p.id, outro(ultimo())), recusa('CODIGO_ERRADO'));
  await assert.rejects(e.confirmar(p.id, ultimo()), recusa('MUITAS_TENTATIVAS'));
});
test('código vencido, usado ou de um pedido inventado não entra', async () => {
  const { e, s, ultimo } = await montar();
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
  const { e, s, ultimo } = await montar();
  const p = await e.pedirCodigo(celular, 'ip');
  const antigo = ultimo();
  s.agora += MIN;
  await e.pedirCodigo(celular, 'ip');
  await assert.rejects(e.confirmar(p.id, antigo), recusa('CODIGO_VENCIDO'));
});
test('tocar duas vezes não manda duas mensagens', async () => {
  const { e, s } = await montar();
  const p = await e.pedirCodigo(celular, 'ip');
  assert.equal((await e.pedirCodigo(celular, 'ip')).id, p.id);
  assert.equal(s.enviados.length, 1);
});
test('limite de mensagens por celular, por origem e por dia', async () => {
  const a = await montar();
  for (let i = 0; i < 5; i++) { await a.e.pedirCodigo(celular, `ip${i}`); a.s.agora += MIN; }
  await assert.rejects(a.e.pedirCodigo(celular, 'ip9'), recusa('MUITAS_TENTATIVAS'));
  const b = await montar();
  for (let i = 0; i < 10; i++) await b.e.pedirCodigo(`8490000010${i}`, 'mesma');
  await assert.rejects(b.e.pedirCodigo('84900000200', 'mesma'), recusa('MUITAS_TENTATIVAS'));
  const c = await montar();
  for (let i = 0; i < 200; i++) await c.e.pedirCodigo(`84900001${String(i).padStart(3, '0')}`, `ip${i}`);
  await assert.rejects(c.e.pedirCodigo('84900009999', 'nova'), recusa('MUITAS_TENTATIVAS'));
});
test('celular inválido ou de fora do Brasil não gera mensagem', async () => {
  const { e, s } = await montar();
  for (const n of ['8432221100', '14155550100', '', 'abc']) await assert.rejects(e.pedirCodigo(n, 'ip'), recusa('CELULAR_INVALIDO'));
  assert.equal(s.enviados.length, 0);
});
test('se a mensagem não sai, avisa e deixa tentar de novo na hora', async () => {
  const { e, s, ultimo } = await montar();
  s.falha = true;
  await assert.rejects(e.pedirCodigo(celular, 'ip'), recusa('ENVIO_FALHOU'));
  s.falha = false;
  const p = await e.pedirCodigo(celular, 'ip');
  assert.equal((await e.confirmar(p.id, ultimo())).conta.celular, celular);
});
test('sessão vencida, encerrada ou falsa não faz nada na conta', async () => {
  const { e, s, ultimo } = await montar();
  const r = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  await assert.rejects(e.criarConta('falsa', 'Marina'), recusa('CODIGO_VENCIDO'));
  await assert.rejects(e.criarConta(r.sessao, '  '), recusa('NOME_INVALIDO'));
  s.agora += 31 * 24 * 60 * MIN;
  assert.equal(await e.quem(r.sessao), null);
  const q = await e.confirmar((await e.pedirCodigo(celular, 'ip')).id, ultimo());
  await e.sair(q.sessao);
  assert.equal(await e.quem(q.sessao), null);
});
test('tentativas ao mesmo tempo também param em cinco', async () => {
  const { e, ultimo } = await montar();
  const p = await e.pedirCodigo(celular, 'ip');
  const r = await Promise.allSettled(Array.from({ length: 8 }, () => e.confirmar(p.id, outro(ultimo()))));
  assert.equal(r.filter((x) => x.status === 'rejected' && recusa('CODIGO_ERRADO')(x.reason)).length, 5);
});
test('SMS: manda para o Brasil, em português, e entende as respostas', async () => {
  const pedidos: { url: string; corpo: string }[] = [];
  const com = (status: number, corpo: object) => smsPelaTwilio({ sid: 'AC1', token: 't', servico: 'VA1' }, (async (url: string, o: RequestInit) => {
    pedidos.push({ url, corpo: String(o.body) });
    return new Response(JSON.stringify(corpo), { status });
  }) as unknown as typeof fetch);
  await com(201, { status: 'pending' }).enviar(celular, 'p1');
  assert.deepEqual(pedidos[0], { url: 'https://verify.twilio.com/v2/Services/VA1/Verifications', corpo: 'To=%2B5584900000077&Channel=sms&Locale=pt-BR' });
  assert.equal(await com(200, { status: 'approved' }).conferir(celular, '123456', 'p1'), 'certo');
  assert.equal(await com(200, { status: 'pending' }).conferir(celular, '123456', 'p1'), 'errado');
  assert.equal(await com(404, {}).conferir(celular, '123456', 'p1'), 'vencido');
  await assert.rejects(com(429, {}).enviar(celular, 'p1'), recusa('MUITAS_TENTATIVAS'));
  await assert.rejects(com(400, { code: 21608 }).enviar(celular, 'p1'), recusa('ENVIO_FALHOU'));
});
test('textbee: manda o código que a entrada confere, um diferente por pedido', async () => {
  const pedidos: { url: string; chave: string; corpo: { recipients: string[]; message: string; deviceId?: string } }[] = [];
  const com = (status: number, aparelho?: string) => smsPeloTextbee({ chave: 'k', aparelho, segredo: 'segredo-do-teste' }, (async (url: string, o: RequestInit) => {
    pedidos.push({ url, chave: (o.headers as Record<string, string>)['x-api-key'], corpo: JSON.parse(String(o.body)) });
    return new Response('{}', { status });
  }) as unknown as typeof fetch);
  const sms = com(200);
  await sms.enviar(celular, 'p1');
  const [p] = pedidos, codigo = /\b\d{6}\b/.exec(p.corpo.message)![0];
  assert.deepEqual([p.url, p.chave, p.corpo.recipients, 'deviceId' in p.corpo], ['https://api.textbee.dev/api/v1/gateway/send-sms', 'k', ['+5584900000077'], false]);
  assert.ok(p.corpo.message.length <= 70);
  assert.equal(await sms.conferir(celular, codigo, 'p1'), 'certo');
  assert.equal(await sms.conferir(celular, outro(codigo), 'p1'), 'errado');
  assert.equal(await sms.conferir(celular, codigo, 'p2'), 'errado');
  assert.equal(await sms.conferir('84900000078', codigo, 'p1'), 'errado');
  await com(200, 'moto').enviar(celular, 'p3');
  assert.equal(pedidos[1].corpo.deviceId, 'moto');
  for (const s of [400, 401, 429]) await assert.rejects(com(s).enviar(celular, 'p1'), recusa('ENVIO_FALHOU'));
});

test('textbee: com a chave ligada, a pessoa entra com o código que chegou', async () => {
  const { banco } = await montar(), u = new URL('https://eco-jato.exemplo/api'), env = { BANCO: banco, SEGREDO_ENTRADA: 's'.repeat(32), TEXTBEE_CHAVE: 'k' };
  const antes = globalThis.fetch;
  let texto = '';
  globalThis.fetch = (async (_: string, o: RequestInit) => { texto = JSON.parse(String(o.body)).message; return new Response('{}'); }) as unknown as typeof fetch;
  try {
    assert.equal(mandaCodigo(env, u, celular), true);
    assert.equal(mandaCodigo({ ...env, TEXTBEE_CHAVE: '' }, u, celular), false);
    const e = abrirEntrada(env, u)!, p = await e.pedirCodigo(celular, 'ip'), codigo = /\b\d{6}\b/.exec(texto)![0];
    await assert.rejects(e.confirmar(p.id, outro(codigo)), recusa('CODIGO_ERRADO'));
    assert.equal((await e.confirmar(p.id, codigo)).conta.celular, celular);
    await assert.rejects(e.confirmar(p.id, codigo), recusa('CODIGO_VENCIDO'));
  } finally { globalThis.fetch = antes; }
});

test('rede social: mesma pessoa, mesma conta; redes diferentes não se misturam', async () => {
  const { e } = await montar();
  const a = await e.entrarPelaRede('google', { sub: '1', nome: 'Marina' });
  assert.equal(await e.entrarPelaRede('google', { sub: '1', nome: 'Outro Nome' }), a);
  assert.notEqual(await e.entrarPelaRede('facebook', { sub: '1', nome: 'Marina' }), a);
  assert.deepEqual(await e.quem(await e.abrirSessao(a)), { id: a, celular: '', nome: 'Marina', vinculos: { gestao: false, equipe: false, parceiroId: null } });
});
test('rede social: a ida volta uma vez, na mesma rede e em dez minutos', async () => {
  const { e, s } = await montar();
  const i = await e.comecarRede('google', 'https://site/entrar', null);
  assert.equal(await e.retomarIda('apple', i.estado), null);
  assert.equal((await e.retomarIda('google', i.estado))?.nonce, i.nonce);
  assert.equal(await e.retomarIda('google', i.estado), null);
  const j = await e.comecarRede('google', 'https://site/entrar', null);
  s.agora += 11 * MIN;
  assert.equal(await e.retomarIda('google', j.estado), null);
});
test('app: o bilhete só vale uma vez e para quem começou', async () => {
  const { e } = await montar();
  const conta = await e.entrarPelaRede('google', { sub: '1', nome: 'Marina' });
  const b = await e.darBilhete(conta, await desafioDe('certo'));
  await assert.rejects(e.trocarBilhete(b, 'errado'), recusa('REDE_RECUSOU'));
  const c = await e.darBilhete(conta, await desafioDe('certo'));
  assert.equal((await e.trocarBilhete(c, 'certo')).conta.id, conta);
  await assert.rejects(e.trocarBilhete(c, 'certo'), recusa('REDE_RECUSOU'));
});
const ida = { estado: 'e', nonce: 'n', verificador: 'v' };
const jwt = (c: object) => `x.${Buffer.from(JSON.stringify(c)).toString('base64url')}.y`;
const responde = (c: object) => (async () => new Response(JSON.stringify(c))) as unknown as typeof fetch;
test('Google: pede só o nome e recusa documento de outro app, outra ida ou vencido', async () => {
  const bom = { aud: 'G', iss: 'https://accounts.google.com', nonce: 'n', exp: 2000, sub: '7', name: 'Marina' };
  const g = (c: object) => conexaoCom('google', { GOOGLE_ID: 'G', GOOGLE_SEGREDO: 's' }, responde({ id_token: jwt(c) }), () => 1_000_000)!;
  const u = new URL(await g(bom).ir(ida, 'https://site/volta'));
  assert.deepEqual([u.searchParams.get('scope'), u.searchParams.get('state'), u.searchParams.get('redirect_uri')], ['openid profile', 'e', 'https://site/volta']);
  assert.deepEqual(await g(bom).voltar('c', ida, 'https://site/volta'), { sub: '7', nome: 'Marina' });
  for (const errado of [{ aud: 'X' }, { iss: 'https://outro' }, { nonce: 'z' }, { exp: 999 }]) await assert.rejects(g({ ...bom, ...errado }).voltar('c', ida, 'v'));
});
test('Apple: assina o pedido com a chave da empresa', async () => {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', par.privateKey)).toString('base64')}\n-----END PRIVATE KEY-----`;
  let segredo = '';
  const a = conexaoCom('apple', { APPLE_ID: 'A', APPLE_EQUIPE: 'T', APPLE_CHAVE_ID: 'K', APPLE_CHAVE: pem }, (async (_: string, o: RequestInit) => {
    segredo = (o.body as URLSearchParams).get('client_secret')!;
    return new Response(JSON.stringify({ id_token: jwt({ aud: 'A', iss: 'https://appleid.apple.com', nonce: 'n', exp: 2000, sub: '9' }) }));
  }) as unknown as typeof fetch, () => 1_000_000)!;
  assert.deepEqual(await a.voltar('c', ida, 'v'), { sub: '9', nome: null });
  const [h, c, f] = segredo.split('.');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, Buffer.from(f, 'base64url'), new TextEncoder().encode(`${h}.${c}`)));
});
test('Facebook: usa o número interno do perfil', async () => {
  const f = conexaoCom('facebook', { FACEBOOK_ID: 'F', FACEBOOK_SEGREDO: 's' }, responde({ access_token: 'p', id: '5', name: 'Marina' }))!;
  assert.deepEqual(await f.voltar('c', ida, 'v'), { sub: '5', nome: 'Marina' });
});
test('rede sem configuração não existe', () => assert.equal(conexaoCom('google', { GOOGLE_ID: 'G' }), null));

test('WhatsApp: manda pelo modelo aprovado, com o código na mensagem e no botão de copiar', async () => {
  const pedidos: { url: string; passe: string; corpo: any }[] = [];
  const com = (status: number, corpo: object = {}) => codigoPeloWhatsapp({ passe: 'P', numero: '105', modelo: 'codigo_de_entrada', segredo: 'segredo-do-teste' }, (async (url: string, o: RequestInit) => {
    pedidos.push({ url, passe: (o.headers as Record<string, string>).Authorization, corpo: JSON.parse(String(o.body)) });
    return new Response(JSON.stringify(corpo), { status });
  }) as unknown as typeof fetch);
  await com(200).enviar(celular, 'p1');
  const [{ url, passe, corpo }] = pedidos, codigo = corpo.template.components[0].parameters[0].text;
  assert.deepEqual([url, passe, corpo.to, corpo.type, corpo.messaging_product], ['https://graph.facebook.com/v27.0/105/messages', 'Bearer P', '5584900000077', 'template', 'whatsapp']);
  assert.deepEqual([corpo.template.name, corpo.template.language.code], ['codigo_de_entrada', 'pt_BR']);
  assert.match(codigo, /^\d{6}$/);
  assert.deepEqual(corpo.template.components[1], { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] });
  assert.equal(await com(200).conferir(celular, codigo, 'p1'), 'certo');
  assert.equal(await com(200).conferir(celular, codigo, 'p2'), 'errado');
  await assert.rejects(com(400, { error: { code: 131056 } }).enviar(celular, 'p1'), recusa('MUITAS_TENTATIVAS'));
  for (const code of [190, 132001, 131042]) await assert.rejects(com(400, { error: { code } }).enviar(celular, 'p1'), recusa('ENVIO_FALHOU'));
});
test('WhatsApp ligado vale antes do SMS; faltando uma chave, continua o SMS', () => {
  const u = new URL('https://eco-jato.exemplo/api'), zap = { WHATSAPP_PASSE: 'P', WHATSAPP_NUMERO: '105' }, twilio = { TWILIO_SID: 'a', TWILIO_TOKEN: 'b', TWILIO_SERVICO: 'c' };
  assert.equal(canalDe({ ...zap, ...twilio, TEXTBEE_CHAVE: 'k' }), 'whatsapp');
  assert.equal(canalDe({ WHATSAPP_PASSE: 'P', ...twilio }), 'sms');
  assert.equal(canalDe({ WHATSAPP_PASSE: 'P' }), null);
  assert.equal(mandaCodigo(zap, u, celular), true);
  assert.equal(mandaCodigo({}, u, celular), false);
});

const peloGoogle = async (m: Awaited<ReturnType<typeof montar>>, sub = '1', nome: string | null = 'Marina') => {
  const conta = await m.e.entrarPelaRede('google', { sub, nome });
  return { conta, sessao: await m.e.abrirSessao(conta) };
};
const confirmar = async (m: Awaited<ReturnType<typeof montar>>, sessao = '') => { m.s.agora += MIN; return m.e.confirmar((await m.e.pedirCodigo(celular, 'ip')).id, m.ultimo(), sessao); };
test('Google sem celular: o código grava o número na mesma conta', async () => {
  const m = await montar(), g = await peloGoogle(m);
  const r = await confirmar(m, g.sessao);
  assert.deepEqual([r.conta.id, r.conta.nome, r.conta.celular], [g.conta, 'Marina', celular]);
  assert.equal((await confirmar(m)).conta.id, g.conta, 'pelo celular chega na mesma conta');
});
test('Google e celular que já tinha conta viram uma só, sem perder as fotos', async () => {
  const m = await montar(), antiga = await confirmar(m), g = await peloGoogle(m);
  m.db.prepare("INSERT INTO fotos (id, conta, criada, corpo) VALUES ('f1', ?, 1, 'x')").run(g.conta);
  const r = await confirmar(m, g.sessao);
  assert.deepEqual([r.conta.id, r.conta.nome], [antiga.conta.id, 'Marina'], 'fica a do celular, com o nome que faltava');
  assert.equal(await m.e.entrarPelaRede('google', { sub: '1', nome: 'Marina' }), antiga.conta.id);
  assert.equal(await m.e.quem(g.sessao), null);
  assert.equal(m.db.prepare("SELECT conta FROM fotos WHERE id = 'f1'").get()!.conta, antiga.conta.id);
  assert.equal(m.db.prepare('SELECT COUNT(*) AS n FROM contas').get()!.n, 1);
});
test('celular de dono, equipe ou parceiro nunca se junta a uma conta do Google', async () => {
  const casos: [string, (m: Awaited<ReturnType<typeof montar>>, id: string) => void][] = [
    ['parceiro cadastrado à mão', (m) => m.db.prepare("INSERT INTO parceiros (id, criado, celular, corpo) VALUES ('q', 1, ?, '{}')").run(celular)],
    ['gestão no banco', (m, id) => m.db.prepare('UPDATE contas SET gestao = 1 WHERE id = ?').run(id)],
    ['cadastro de parceiro', (m, id) => m.db.prepare("INSERT INTO candidaturas (conta, id, situacao, versao, corpo) VALUES (?, 'c', 'enviado', 1, '{}')").run(id)],
  ];
  for (const [nome, preparar] of casos) {
    const m = await montar(), dona = await confirmar(m), g = await peloGoogle(m);
    preparar(m, dona.conta.id);
    assert.equal((await confirmar(m, g.sessao)).conta.id, dona.conta.id, nome);
    assert.equal(await m.e.entrarPelaRede('google', { sub: '1', nome: null }), g.conta, nome);
  }
  const m = await montar((c) => c === celular), g = await peloGoogle(m), r = await confirmar(m, g.sessao);
  assert.notEqual(r.conta.id, g.conta, 'número da lista de donos, mesmo sem conta ainda');
  assert.equal((await m.e.quem(g.sessao))?.celular, '');
});
test('conta do Google que já tem pedido ou celular não é apagada nem trocada', async () => {
  const m = await montar(), dona = await confirmar(m), g = await peloGoogle(m);
  m.db.prepare("INSERT INTO pedidos (id, numero, chave, conta, data, aberto, corpo) VALUES ('p', 1, 'k', ?, '2027-01-04', 1, '{}')").run(g.conta);
  assert.equal((await confirmar(m, g.sessao)).conta.id, dona.conta.id);
  assert.equal((await m.e.quem(g.sessao))?.id, g.conta);
  const n = await montar(), h = await peloGoogle(n), com = await confirmar(n, h.sessao);
  n.s.agora += MIN;
  const outra = await n.e.confirmar((await n.e.pedirCodigo('84900000078', 'ip')).id, n.ultimo(), com.sessao);
  assert.notEqual(outra.conta.id, h.conta, 'quem já tem celular entra na conta do outro número');
  assert.equal((await n.e.quem(com.sessao))?.celular, celular);
});
test('código errado não mexe na conta do Google', async () => {
  const m = await montar(), g = await peloGoogle(m), p = await m.e.pedirCodigo(celular, 'ip');
  await assert.rejects(m.e.confirmar(p.id, outro(m.ultimo()), g.sessao), recusa('CODIGO_ERRADO'));
  assert.equal((await m.e.quem(g.sessao))?.celular, '');
});
test('as tabelas são criadas em uma ida só ao banco', async () => {
  let lotes = 0, soltos = 0;
  const comando = { first: async () => null, run: async () => { soltos++; } };
  await criarTabelas({ prepare: () => ({ bind: () => comando }), batch: async (c) => { lotes++; assert.ok(c.length > 30); } });
  assert.deepEqual([lotes, soltos], [1, 0]);
});
