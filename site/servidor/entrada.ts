/** O pedaço do D1 da Cloudflare que a entrada usa. */
export type Banco = { prepare(sql: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null>; run(): Promise<unknown> } } };
type Dep = { banco: Banco; segredo: string; agora(): number; enviar(celular: string, texto: string): Promise<void> };

export type MotivoDaRecusa = 'CELULAR_INVALIDO' | 'NOME_INVALIDO' | 'CODIGO_ERRADO' | 'CODIGO_VENCIDO' | 'MUITAS_TENTATIVAS' | 'ENVIO_FALHOU' | 'ENTRADA_INDISPONIVEL';
export class Recusa extends Error {
  codigo: MotivoDaRecusa;
  constructor(codigo: MotivoDaRecusa) { super(codigo); this.codigo = codigo; }
}

const MIN = 60_000, HORA = 60 * MIN, DIA = 24 * HORA;
const regras = { validade: 10 * MIN, reenvio: 30_000, erros: 5, porCelular: 5, porOrigem: 10, porDia: 200, sessao: 30 * DIA };

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const aleatorio = (n: number) => crypto.getRandomValues(new Uint8Array(n));
/** Sorteio sem preferência: descarta o que passaria do último milhão inteiro. */
function sortear(): string {
  for (;;) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0];
    if (n < 4_294_000_000) return String(n % 1_000_000).padStart(6, '0');
  }
}

type Linha = { id: string; celular: string; nome: string | null; gestao: number; equipe: number; parceiro: string | null };
const publica = (l: Linha) => ({ id: l.id, celular: l.celular, nome: l.nome, vinculos: { gestao: !!l.gestao, equipe: !!l.equipe, parceiroId: l.parceiro } });

/** Manda e confere o código, guarda a conta e a sessão. O código e a sessão só ficam no banco como resumo. */
export function criarEntrada({ banco, segredo, agora, enviar }: Dep) {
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
      const codigo = sortear();
      const de = await resumir(`origem:${origem}`);
      // O limite vai na mesma instrução que grava, para dois pedidos juntos não passarem.
      const gravou = await um(
        `INSERT INTO codigos (id, celular, origem, resumo, criado, vence) SELECT ?, ?, ?, ?, ?, ?
         WHERE (SELECT COUNT(*) FROM codigos WHERE celular = ? AND criado > ?) < ?
           AND (SELECT COUNT(*) FROM codigos WHERE origem = ? AND criado > ?) < ?
           AND (SELECT COUNT(*) FROM codigos WHERE criado > ?) < ? RETURNING id`,
        novo.id, celular, de, await resumir(`${novo.id}:${codigo}`), t, novo.vence,
        celular, t - HORA, regras.porCelular, de, t - HORA, regras.porOrigem, t - DIA, regras.porDia);
      if (!gravou) throw new Recusa('MUITAS_TENTATIVAS');
      await fazer('UPDATE codigos SET vence = 0 WHERE celular = ? AND id <> ?', celular, novo.id);
      try {
        await enviar(celular, `Eco Jato: seu código é ${codigo}. Vale por 10 minutos. Não passe para ninguém.`);
      } catch {
        await fazer('UPDATE codigos SET vence = 0 WHERE id = ?', novo.id);
        throw new Recusa('ENVIO_FALHOU');
      }
      return pedido(novo);
    },

    async confirmar(id: string, codigo: string) {
      const t = agora();
      const certo = await um<{ celular: string }>(
        'UPDATE codigos SET usado = 1 WHERE id = ? AND resumo = ? AND usado = 0 AND vence > ? AND erros < ? RETURNING celular', id, await resumir(`${id}:${codigo}`), t, regras.erros);
      if (!certo) {
        if (await um('UPDATE codigos SET erros = erros + 1 WHERE id = ? AND usado = 0 AND vence > ? AND erros < ? RETURNING erros', id, t, regras.erros)) throw new Recusa('CODIGO_ERRADO');
        throw new Recusa(await um('SELECT id FROM codigos WHERE id = ? AND usado = 0 AND vence > ?', id, t) ? 'MUITAS_TENTATIVAS' : 'CODIGO_VENCIDO');
      }
      await fazer('INSERT INTO contas (id, celular, criada) VALUES (?, ?, ?) ON CONFLICT (celular) DO NOTHING', crypto.randomUUID(), certo.celular, t);
      const conta = (await um<Linha>('SELECT * FROM contas WHERE celular = ?', certo.celular))!;
      const sessao = hex(aleatorio(32));
      await fazer('INSERT INTO sessoes (resumo, conta, vence) VALUES (?, ?, ?)', await resumir(`sessao:${sessao}`), conta.id, t + regras.sessao);
      return { conta: publica(conta), sessao };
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
