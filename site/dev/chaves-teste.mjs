import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

/**
 * Copia as chaves de `site/.dev.vars` para o site de teste e pergunta os celulares reais dos donos.
 * Nunca mostra o valor de uma chave. `CONTAS_DE_TESTE` e os celulares fictícios ficam de fora.
 */
const levar = ['TWILIO_SID', 'TWILIO_TOKEN', 'TWILIO_SERVICO', 'WHATSAPP_PASSE', 'WHATSAPP_NUMERO', 'WHATSAPP_MODELO', 'GOOGLE_ID', 'GOOGLE_SEGREDO', 'FACEBOOK_ID', 'FACEBOOK_SEGREDO'];
const linhas = readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8').split(/\r?\n/).map((l) => /^([A-Z_]+)=(.*)$/.exec(l)).filter(Boolean);
const locais = Object.fromEntries(linhas.map(([, k, v]) => [k, v.trim().replace(/^(["'])(.*)\1$/, '$2')]));
const chaves = Object.fromEntries(levar.filter((k) => locais[k]).map((k) => [k, locais[k]]));

const tela = createInterface({ input: process.stdin, output: process.stdout });
const celulares = async (pergunta) => {
  for (;;) {
    const lista = (await tela.question(pergunta)).split(',').map((x) => x.replace(/\D/g, '').replace(/^55(?=\d{11}$)/, '')).filter(Boolean);
    if (lista.every((n) => /^[1-9]{2}9\d{8}$/.test(n) && !/^849000000\d\d$/.test(n))) return lista.join(',');
    console.log('Confira os números: DDD e 9 dígitos, separados por vírgula.');
  }
};
const donos = await celulares('Celulares dos donos, com DDD, separados por vírgula: ');
const equipe = await celulares('Celulares da equipe própria (Enter para pular): ');
if (donos) chaves.GESTAO = donos;
if (equipe) chaves.EQUIPE = equipe;
console.log(`\nVai para o site de teste: ${Object.keys(chaves).join(', ')}`);
const sim = /^s/i.test(await tela.question('Enviar? (s/n) '));
tela.close();
if (!sim) process.exit();
// As chaves vão pela entrada do comando, não por arquivo nem pela linha de comando.
// Na pasta do site: aberto como administrador, o PowerShell começa em System32, onde o Wrangler não pode gravar.
const r = spawnSync('npx -y wrangler pages secret bulk --project-name eco-jato-teste', { input: JSON.stringify(chaves), stdio: ['pipe', 'inherit', 'inherit'], shell: true, cwd: join(import.meta.dirname, '..') });
console.log(r.status ? '\nNão deu certo. Nada mudou no site atual.' : '\nPronto. Agora rode o segundo comando, que publica o teste.');
