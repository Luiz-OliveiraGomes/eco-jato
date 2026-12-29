import { desafioDe, type Ida, type Pessoa, type Rede } from './social.ts';

/** O pedaço do D1 da Cloudflare que a entrada usa. */
export type Comando = { first<T>(): Promise<T | null>; run(): Promise<unknown> };
export type Banco = { prepare(sql: string): { bind(...v: unknown[]): Comando } };
/** Quem manda a mensagem e sabe o código certo. `id`: o pedido de código. */
export type EnvioDeCodigo = { enviar(celular: string, id: string): Promise<void>; conferir(celular: string, codigo: string, id: string): Promise<'certo' | 'errado' | 'vencido'> };
type Dep = { banco: Banco; segredo: string; agora(): number; sms: EnvioDeCodigo; /** Celulares de dono e equipe, que nunca se juntam a uma conta de rede. */ reservado?(celular: string): boolean };

export type MotivoDaRecusa = 'CELULAR_INVALIDO' | 'NOME_INVALIDO' | 'CODIGO_ERRADO' | 'CODIGO_VENCIDO' | 'MUITAS_TENTATIVAS' | 'ENVIO_FALHOU' | 'ENTRADA_INDISPONIVEL' | 'REDE_RECUSOU';
export class Recusa extends Error {
  codigo: MotivoDaRecusa;
  constructor(codigo: MotivoDaRecusa) { super(codigo); this.codigo = codigo; }
}

const MIN = 60_000, HORA = 60 * MIN, DIA = 24 * HORA;
const regras = { validade: 10 * MIN, reenvio: 30_000, tentativas: 5, porCelular: 5, porOrigem: 10, porDia: 200, sessao: 30 * DIA };

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const aleatorio = (n: number) => crypto.getRandomValues(new Uint8Array(n));
type Linha = { id: string; celular: string | null; nome: string | null; gestao: number; equipe: number; parceiro: string | null };
const publica = (l: Linha) => ({ id: l.id, celular: l.celular ?? '', nome: l.nome, vinculos: { gestao: !!l.gestao, equipe: !!l.equipe, parceiroId: l.parceiro } });

/** Limita os pedidos de código, guarda a conta e abre a sessão, que no banco só existe como resumo. */
export function criarEntrada({ banco, segredo, agora, sms, reservado = () => false }: Dep) {
  const um = <T,>(sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v).first<T>();
  const fazer = (sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v).run();
  const chave = crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const resumir = async (t: string) => hex(await crypto.subtle.sign('HMAC', await chave, new TextEncoder().encode(t)));
  const daSessao = async (sessao: string) => um<Linha>(
    'SELECT c.* FROM sessoes s JOIN contas c ON c.id = s.conta WHERE s.resumo = ? AND s.vence > ?', await resumir(`sessao:${sessao}`), agora());
  const exigirConta = async (sessao: string) => {
    const c = await daSessao(sessao);
    if (!c) throw new Recusa('CODIGO_VENCIDO');
    return c;
  };
  const abrirSessao = async (conta: string) => {
    const sessao = hex(aleatorio(32));
    await fazer('INSERT INTO sessoes (resumo, conta, vence) VALUES (?, ?, ?)', await resumir(`sessao:${sessao}`), conta, agora() + regras.sessao);
    return sessao;
  };
  /**
   * Quem entrou por uma rede e agora confirmou o celular. Devolve a conta que fica: a mesma, com o número gravado, ou a que já era desse número.
   * Dono, equipe e parceiro nunca se juntam: um código enganado não pode abrir a área deles para uma conta de fora.
   */
  const juntarCelular = async (sessao: string, celular: string): Promise<string | null> => {
    const g = sessao ? await daSessao(sessao) : null;
    if (!g || g.celular || reservado(celular) || (await um('SELECT id FROM parceiros WHERE celular = ?', celular))) return null;
    const dona = await um<Linha>('SELECT * FROM contas WHERE celular = ?', celular);
    if (!dona) return (await um<{ id: string }>('UPDATE contas SET celular = ? WHERE id = ? AND celular IS NULL AND NOT EXISTS (SELECT 1 FROM contas WHERE celular = ?) RETURNING id', celular, g.id, celular))?.id ?? null;
    const comArea = (c: Linha) => !!(c.gestao || c.equipe || c.parceiro);
    if (comArea(g) || comArea(dona) || (await um('SELECT id FROM candidaturas WHERE conta IN (?, ?)', g.id, dona.id))) return null;
    // Conta que já tem pedido fica como está: o pedido guarda por dentro de quem ele é.
    if (await um('SELECT id FROM pedidos WHERE conta = ? UNION ALL SELECT id FROM moveis WHERE conta = ? LIMIT 1', g.id, g.id)) return null;
    // Nesta ordem, uma falha no meio não perde nada: a rede já leva à conta certa.
    await fazer('UPDATE redes SET conta = ? WHERE conta = ?', dona.id, g.id);
    await fazer('UPDATE fotos SET conta = ? WHERE conta = ?', dona.id, g.id);
    if (!dona.nome && g.nome) await fazer('UPDATE contas SET nome = ? WHERE id = ? AND nome IS NULL', g.nome, dona.id);
    for (const t of ['bilhetes', 'aparelhos', 'sessoes']) await fazer(`DELETE FROM ${t} WHERE conta = ?`, g.id);
    await fazer('DELETE FROM contas WHERE id = ?', g.id);
    return dona.id;
  };
  const pedido = (p: { id: string; celular: string; criado: number; vence: number }) => ({
    id: p.id, celular: p.celular, reenviarEm: new Date(p.criado + regras.reenvio).toISOString(), venceEm: new Date(p.vence).toISOString(),
  });

  return {
    async pedirCodigo(celular: string, origem: string) {
      if (!/^[1-9]{2}9\d{8}$/.test(celular)) throw new Recusa('CELULAR_INVALIDO');
      const t = agora();
      const recente = await um<{ id: string; celular: string; criado: number; vence: number }>(
        'SELECT id, celular, criado, vence FROM codigos WHERE celular = ? AND criado > ? AND vence > ? AND usado = 0 ORDER BY criado DESC LIMIT 1', celular, t - regras.reenvio, t);
      if (recente) return pedido(recente);

      await fazer('DELETE FROM codigos WHERE criado < ?', t - DIA);
      await fazer('DELETE FROM sessoes WHERE vence < ?', t);
      const novo = { id: hex(aleatorio(16)), celular, criado: t, vence: t + regras.validade };
      const de = await resumir(`origem:${origem}`);
      // O limite vai na mesma instrução que grava, para dois pedidos juntos não passarem.
      const gravou = await um(
        `INSERT INTO codigos (id, celular, origem, criado, vence) SELECT ?, ?, ?, ?, ?
         WHERE (SELECT COUNT(*) FROM codigos WHERE celular = ? AND criado > ?) < ?
           AND (SELECT COUNT(*) FROM codigos WHERE origem = ? AND criado > ?) < ?
           AND (SELECT COUNT(*) FROM codigos WHERE criado > ?) < ? RETURNING id`,
        novo.id, celular, de, t, novo.vence,
        celular, t - HORA, regras.porCelular, de, t - HORA, regras.porOrigem, t - DIA, regras.porDia);
      if (!gravou) throw new Recusa('MUITAS_TENTATIVAS');
      await fazer('UPDATE codigos SET vence = 0 WHERE celular = ? AND id <> ?', celular, novo.id);
      try {
        await sms.enviar(celular, novo.id);
      } catch (e) {
        await fazer('UPDATE codigos SET vence = 0 WHERE id = ?', novo.id);
        throw e instanceof Recusa ? e : new Recusa('ENVIO_FALHOU');
      }
      return pedido(novo);
    },

    /** `sessao`: de quem já entrou por uma rede e só falta o celular. */
    async confirmar(id: string, codigo: string, sessao = '') {
      const t = agora();
      // Conta a tentativa antes de conferir: várias ao mesmo tempo não passam do limite.
      const p = await um<{ celular: string }>(
        'UPDATE codigos SET tentativas = tentativas + 1 WHERE id = ? AND usado = 0 AND vence > ? AND tentativas < ? RETURNING celular', id, t, regras.tentativas);
      if (!p) throw new Recusa(await um('SELECT id FROM codigos WHERE id = ? AND usado = 0 AND vence > ?', id, t) ? 'MUITAS_TENTATIVAS' : 'CODIGO_VENCIDO');
      const resposta = /^\d{6}$/.test(codigo) ? await sms.conferir(p.celular, codigo, id) : 'errado';
      if (resposta === 'errado') throw new Recusa('CODIGO_ERRADO');
      if (resposta === 'vencido' || !(await um('UPDATE codigos SET usado = 1 WHERE id = ? AND usado = 0 RETURNING id', id))) throw new Recusa('CODIGO_VENCIDO');
      const junta = await juntarCelular(sessao, p.celular);
      if (!junta) await fazer('INSERT INTO contas (id, celular, criada) VALUES (?, ?, ?) ON CONFLICT (celular) DO NOTHING', crypto.randomUUID(), p.celular, t);
      const conta = (await um<Linha>('SELECT * FROM contas WHERE celular = ?', p.celular))!;
      return { conta: publica(conta), sessao: await abrirSessao(conta.id) };
    },

    /** `desafio`: só o app usa. Prova, na volta, que quem troca o bilhete é quem começou. */
    async comecarRede(rede: Rede, destino: string, desafio: string | null): Promise<Ida> {
      const ida = { estado: hex(aleatorio(32)), nonce: hex(aleatorio(16)), verificador: hex(aleatorio(32)) };
      await fazer('DELETE FROM idas WHERE vence < ?', agora());
      await fazer('INSERT INTO idas (resumo, rede, nonce, verificador, destino, desafio, vence) VALUES (?, ?, ?, ?, ?, ?, ?)', await resumir(`ida:${ida.estado}`), rede, ida.nonce, ida.verificador, destino, desafio, agora() + regras.validade);
      return ida;
    },
    /** Cada ida volta uma vez só. */
    async retomarIda(rede: Rede, estado: string) {
      const i = await um<{ nonce: string; verificador: string; destino: string; desafio: string | null }>(
        'DELETE FROM idas WHERE resumo = ? AND rede = ? AND vence > ? RETURNING nonce, verificador, destino, desafio', await resumir(`ida:${estado}`), rede, agora());
      return i && { ...i, estado };
    },
    /** Conta da rede é sempre a mesma pelo número interno dela, nunca por nome ou e-mail. */
    async entrarPelaRede(rede: Rede, p: Pessoa) {
      const nova = crypto.randomUUID();
      const nome = p.nome?.trim().slice(0, 60) || null;
      if (await um('INSERT INTO redes (rede, sub, conta) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING conta', rede, p.sub, nova)) {
        await fazer('INSERT INTO contas (id, nome, criada) VALUES (?, ?, ?)', nova, nome, agora());
      }
      return (await um<{ conta: string }>('SELECT conta FROM redes WHERE rede = ? AND sub = ?', rede, p.sub))!.conta;
    },
    abrirSessao,
    async darBilhete(conta: string, desafio: string) {
      const bilhete = hex(aleatorio(32));
      await fazer('INSERT INTO bilhetes (resumo, conta, desafio, vence) VALUES (?, ?, ?, ?)', await resumir(`bilhete:${bilhete}`), conta, desafio, agora() + 2 * MIN);
      return bilhete;
    },
    async trocarBilhete(bilhete: string, verificador: string) {
      const b = await um<{ conta: string; desafio: string }>('DELETE FROM bilhetes WHERE resumo = ? AND vence > ? RETURNING conta, desafio', await resumir(`bilhete:${bilhete}`), agora());
      if (!b || b.desafio !== (await desafioDe(verificador))) throw new Recusa('REDE_RECUSOU');
      const sessao = await abrirSessao(b.conta);
      return { conta: publica((await daSessao(sessao))!), sessao };
    },

    async criarConta(sessao: string, nome: string) {
      const limpo = nome.trim().slice(0, 60);
      if (limpo.length < 2) throw new Recusa('NOME_INVALIDO');
      const c = await exigirConta(sessao);
      if (!c.nome) await fazer('UPDATE contas SET nome = ? WHERE id = ? AND nome IS NULL', limpo, c.id);
      return publica({ ...c, nome: c.nome ?? limpo });
    },
    async pedirExclusao(sessao: string) {
      const c = await exigirConta(sessao);
      await fazer('UPDATE contas SET exclusao = ? WHERE id = ? AND exclusao IS NULL', agora(), c.id);
    },
    async quem(sessao: string) {
      const c = await daSessao(sessao);
      return c && publica(c);
    },
    sair: async (sessao: string) => { await fazer('DELETE FROM sessoes WHERE resumo = ?', await resumir(`sessao:${sessao}`)); },
  };
}
