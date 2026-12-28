import type { Banco } from './entrada.ts';

/** gestao, equipe e parceiro só mudam por quem administra o banco, nunca por pedido do site ou do app. */
const tabelas = [
  `CREATE TABLE IF NOT EXISTS codigos (id TEXT PRIMARY KEY, celular TEXT NOT NULL, origem TEXT NOT NULL, criado INTEGER NOT NULL, vence INTEGER NOT NULL, tentativas INTEGER NOT NULL DEFAULT 0, usado INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS codigos_celular ON codigos (celular, criado)`,
  `CREATE INDEX IF NOT EXISTS codigos_criado ON codigos (criado)`,
  `CREATE TABLE IF NOT EXISTS contas (id TEXT PRIMARY KEY, celular TEXT UNIQUE, nome TEXT, criada INTEGER NOT NULL, gestao INTEGER NOT NULL DEFAULT 0, equipe INTEGER NOT NULL DEFAULT 0, parceiro TEXT, exclusao INTEGER)`,
  `CREATE TABLE IF NOT EXISTS redes (rede TEXT NOT NULL, sub TEXT NOT NULL, conta TEXT NOT NULL, PRIMARY KEY (rede, sub))`,
  `CREATE TABLE IF NOT EXISTS idas (resumo TEXT PRIMARY KEY, rede TEXT NOT NULL, nonce TEXT NOT NULL, verificador TEXT NOT NULL, destino TEXT NOT NULL, desafio TEXT, vence INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bilhetes (resumo TEXT PRIMARY KEY, conta TEXT NOT NULL, desafio TEXT NOT NULL, vence INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessoes (resumo TEXT PRIMARY KEY, conta TEXT NOT NULL, vence INTEGER NOT NULL)`,
];
export async function criarTabelas(banco: Banco) {
  for (const t of tabelas) await banco.prepare(t).bind().run();
}
