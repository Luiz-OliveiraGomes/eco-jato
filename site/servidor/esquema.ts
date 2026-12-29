import type { Banco, Comando } from './entrada.ts';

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
  // O pedido inteiro vai em `corpo`; as outras colunas só servem para procurar.
  `CREATE TABLE IF NOT EXISTS pedidos (id TEXT PRIMARY KEY, numero INTEGER NOT NULL UNIQUE, chave TEXT NOT NULL UNIQUE, conta TEXT NOT NULL, data TEXT NOT NULL, aberto INTEGER NOT NULL, corpo TEXT NOT NULL, recebido TEXT)`,
  `CREATE INDEX IF NOT EXISTS pedidos_conta ON pedidos (conta)`,
  `CREATE INDEX IF NOT EXISTS pedidos_data ON pedidos (data)`,
  `CREATE INDEX IF NOT EXISTS pedidos_aberto ON pedidos (aberto)`,
  `CREATE TABLE IF NOT EXISTS moveis (id TEXT PRIMARY KEY, conta TEXT NOT NULL, corpo TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS moveis_conta ON moveis (conta)`,
  `CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, conta TEXT NOT NULL, pedido TEXT, criada INTEGER NOT NULL, vence TEXT, corpo TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS fotos_conta ON fotos (conta)`,
  // O celular do parceiro fica fora de `corpo`, que é o que o cliente chega a ver.
  `CREATE TABLE IF NOT EXISTS parceiros (id TEXT PRIMARY KEY, criado INTEGER NOT NULL, celular TEXT NOT NULL DEFAULT '', corpo TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS atribuicoes (pedido TEXT PRIMARY KEY, corpo TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS retratos (id TEXT PRIMARY KEY, corpo TEXT NOT NULL)`,
  // Quem quer ser parceiro. O documento e a selfie ficam em `provas` só até a empresa decidir.
  `CREATE TABLE IF NOT EXISTS candidaturas (conta TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, situacao TEXT NOT NULL, versao INTEGER NOT NULL, cpf TEXT NOT NULL DEFAULT '', corpo TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS candidaturas_cpf ON candidaturas (cpf)`,
  `CREATE TABLE IF NOT EXISTS provas (id TEXT PRIMARY KEY, conta TEXT NOT NULL, tipo TEXT NOT NULL, criada INTEGER NOT NULL, corpo TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS provas_conta ON provas (conta)`,
  // Dinheiro do parceiro. O livro só recebe linhas novas, uma por fato. O Pix completo fica só até a empresa pagar.
  `CREATE TABLE IF NOT EXISTS livro (origem TEXT PRIMARY KEY, parceiro TEXT NOT NULL, centavos INTEGER NOT NULL, corpo TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS livro_parceiro ON livro (parceiro)`,
  `CREATE TABLE IF NOT EXISTS resgates (id TEXT PRIMARY KEY, chave TEXT NOT NULL UNIQUE, parceiro TEXT NOT NULL, criado TEXT NOT NULL, aberto INTEGER NOT NULL, pix TEXT NOT NULL, corpo TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS recebedores (parceiro TEXT PRIMARY KEY, mudou INTEGER NOT NULL, corpo TEXT NOT NULL)`,
  // Para onde vai o aviso no celular.
  `CREATE TABLE IF NOT EXISTS aparelhos (endereco TEXT PRIMARY KEY, conta TEXT NOT NULL, parceiro TEXT NOT NULL, visto INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS aparelhos_parceiro ON aparelhos (parceiro)`,
  // Uma linha só. Quem grava precisa ter lido a versão atual.
  `CREATE TABLE IF NOT EXISTS trava (id INTEGER PRIMARY KEY CHECK (id = 1), versao INTEGER NOT NULL)`,
  `INSERT OR IGNORE INTO trava (id, versao) VALUES (1, 0)`,
];
/** Em uma ida só ao banco: publicado, isto roda a cada servidor novo, e uma por uma levava mais de 4 segundos. */
export async function criarTabelas(banco: Banco & { batch?(c: Comando[]): Promise<unknown> }) {
  const comandos = tabelas.map((t) => banco.prepare(t).bind());
  if (banco.batch) await banco.batch(comandos);
  else for (const c of comandos) await c.run();
}
