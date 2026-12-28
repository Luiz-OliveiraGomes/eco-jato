CREATE TABLE IF NOT EXISTS codigos (
  id TEXT PRIMARY KEY, celular TEXT NOT NULL, origem TEXT NOT NULL, resumo TEXT NOT NULL,
  criado INTEGER NOT NULL, vence INTEGER NOT NULL, erros INTEGER NOT NULL DEFAULT 0, usado INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS codigos_celular ON codigos (celular, criado);
CREATE INDEX IF NOT EXISTS codigos_criado ON codigos (criado);
-- gestao, equipe e parceiro só mudam por quem administra o banco, nunca por pedido do site ou do app.
CREATE TABLE IF NOT EXISTS contas (
  id TEXT PRIMARY KEY, celular TEXT NOT NULL UNIQUE, nome TEXT, criada INTEGER NOT NULL,
  gestao INTEGER NOT NULL DEFAULT 0, equipe INTEGER NOT NULL DEFAULT 0, parceiro TEXT, exclusao INTEGER
);
CREATE TABLE IF NOT EXISTS sessoes (resumo TEXT PRIMARY KEY, conta TEXT NOT NULL, vence INTEGER NOT NULL);
