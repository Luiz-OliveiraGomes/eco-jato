# App ligado ao servidor do site: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gestão e Equipe do app trabalham sobre os pedidos reais do servidor do site.

**Architecture:** O servidor (`site/functions/api`) ganha a área `equipe` e a decisão de peça diferente. O app ganha um cliente (`dados/servidor-empresa.ts`) com os contratos `ServidorGestao` e `ServidorEquipe` que as telas já usam; `estado/servidor.ts` troca só essas duas partes.

**Tech Stack:** Cloudflare Pages Functions + D1, node:test, Expo 58, zustand, jest.

**Spec:** `docs/superpowers/specs/2026-12-28-app-com-o-site-design.md`

## Global Constraints

- Nada é publicado. Nenhuma chave de `.dev.vars` é mostrada ou copiada.
- Parceiros e financeiro continuam locais.
- Pouco texto na tela, em português, sem jargão.
- Outra sessão edita `site/`: reler antes de editar, trocar só o trecho necessário, não registrar no git o trabalho dela.

## Review Focus

1. Acesso vence com registros na fila: nada se perde (Tarefa 3).
2. A mesma foto ou ação é reenviada depois de resposta perdida: não duplica (Tarefas 2 e 3).
3. O arquivo da foto sumiu do aparelho: só ela é recusada, o resto da fila segue (Tarefa 3).
4. Pedido cancelado pelo cliente com a equipe sem internet: registro recusado, com aviso (Tarefa 2).
5. Equipe pede a foto ou o registro de um pedido ainda não confirmado: não encontrado (Tarefa 2).

### Tarefa 1: quem é da empresa

**Files:** `site/servidor/chamada.ts`, `site/servidor/porta.ts`, `site/functions/api/entrada/[acao].ts`; teste em `site/servidor/equipe.test.ts`

**Interfaces:** `Ambiente.EQUIPE?: string`; `vinculosDe(conta, env): { gestao: boolean; equipe: boolean; parceiroId: string | null }`; `Pessoa = { id; gestao; equipe }`

- [ ] Teste: celular em `EQUIPE` recebe `vinculos.equipe === true` em `confirmar`, `conta` e `eu`; em `GESTAO`, `vinculos.gestao === true`; cliente, os dois falsos. Falha.
- [ ] Implementar `vinculosDe` e usar nos dois lugares. Passa.

### Tarefa 2: área da equipe no servidor

**Files:** criar `site/functions/api/equipe/[acao].ts`; modificar `site/servidor/pedidos.ts`, `site/servidor/ler.ts`, `site/functions/api/gestao/[acao].ts`; teste em `site/servidor/equipe.test.ts`

**Interfaces:**
- `lerAcao(v): AcaoEquipe`, `lerOpcoes(tipo, v)`
- `pedidos.equipe`: `agenda(data)`, `registrar(a)`, `guardarFoto(pedido, id, corpo)`, `foto(id)`
- rotas `equipe/agenda {data}`, `registrar {acao}`, `foto {pedido, id, corpo}`, `ver-foto {id}`; `gestao/divergencia {id, decisao, centavos?}`

- [ ] Testes, que falham primeiro: cliente e visitante recusados; agenda só com visita confirmada, sem celular, valor nem ajuda; data fora de ontem a +7 dias recusada; caminho completo até `concluido`, e o cliente lê as etapas e a foto; mesma ação duas vezes não repete; ação em pedido não confirmado, cancelado ou com peça inexistente recusada; foto de pedido não confirmado não aparece; peça diferente: equipe relata, gestão propõe, cliente aceita.
- [ ] Implementar. Passam, junto com os testes que já existiam.

### Tarefa 3: cliente do app

**Files:** criar `app/src/dados/servidor-empresa.ts` e teste; modificar `app/src/dominio/equipe.ts` e teste

**Interfaces:** `criarServidorDaEmpresa({ base, buscar?, lerArquivo(uri): Promise<string>, semSessao() }): { gestao: GestaoDaEmpresa; equipe: ServidorEquipe; foto(id): Promise<string> }`

- [ ] Testes, que falham primeiro: fila espera com `SEM_SESSAO` e `SEM_SERVIDOR`; foto sobe antes do registro; foto já enviada (`foto:`) não sobe de novo; arquivo sumido vira recusa; queda vira `SEM_CONEXAO`; `SEM_SESSAO` chama `semSessao`.
- [ ] Implementar. Passam.

### Tarefa 4: telas

**Files:** `app/src/estado/servidor.ts`, `app/src/dev/contas-ficticias.ts`, `app/src/app/gestao/[id].tsx`, `app/src/app/gestao/index.tsx`, `app/src/recursos/Miniaturas.tsx`

- [ ] `servidor` usa o real em `gestao` e `equipe`; horários por `configurarEmpresa(empresaDoSite)`.
- [ ] Gestão: preço de tabela tem **Confirmar visita**; os outros seguem com o valor a definir.
- [ ] Miniaturas abrem `foto:<id>` pelo servidor.
- [ ] Contas fictícias passam pelo servidor, menos a do parceiro.
- [ ] Tipos, regras de estilo e todos os testes passam.

### Tarefa 5: do site ao app

- [ ] Pedido feito no site, confirmado e executado no app, visto concluído no site.
- [ ] Notas 13 e 16 do Obsidian atualizadas.
