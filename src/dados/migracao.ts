import type { Pedido } from '@/dominio/tipos';
import type { Banco } from './servidor-demo';

const ORIGEM = 'equipe-v1';
const chave = (tipo: string, id: string) => `${ORIGEM}:${tipo}:${id}`;

/** Registro que veio pronto com o app e ninguém mexeu. */
const intocado = (p: Pedido) =>
  p.id.startsWith('demo-') && !p.acoesAplicadas.length && !p.ajudas.length && !p.divergencia && new Set(p.historico.map((h) => h.em)).size <= 1;

/**
 * Junta o histórico antigo (só equipe própria) ao banco único. Compara por origem e id,
 * nunca por número, nome ou celular. O que já entrou fica anotado no próprio banco:
 * interromper no meio ou repetir não perde nem duplica.
 * `trocas` diz o id novo de quem já existia com andamento nos dois lados.
 */
export function juntarBancos<B extends Banco>(atual: B, antigo: Banco | null): { banco: B; trocas: Record<string, string> } {
  const trocas: Record<string, string> = {};
  if (!antigo) return { banco: atual, trocas };
  const feitos = new Set(atual.importados);
  const novos = (tipo: string, id: string) => !feitos.has(chave(tipo, id)) && !!feitos.add(chave(tipo, id));

  const moveis = [...atual.moveis];
  const outroMovel: Record<string, string> = {};
  for (const m of antigo.moveis) {
    if (!novos('movel', m.id)) continue;
    const igual = moveis.find((x) => x.id === m.id);
    if (!igual) moveis.push(m);
    else if (igual.apelido !== m.apelido) {
      outroMovel[m.id] = `${ORIGEM}-${m.id}`;
      moveis.push({ ...m, id: outroMovel[m.id] });
    }
  }

  let pedidos = [...atual.pedidos];
  for (const p of antigo.pedidos) {
    if (!novos('pedido', p.id)) continue;
    const vindo: Pedido = { ...p, pecas: p.pecas.map((x) => ({ ...x, movelId: (x.movelId && outroMovel[x.movelId]) ?? x.movelId })) };
    const igual = pedidos.find((x) => x.id === p.id);
    if (!igual) pedidos.push(vindo);
    else if (intocado(p)) continue;
    else if (intocado(igual)) pedidos = pedidos.map((x) => (x.id === p.id ? vindo : x));
    else {
      trocas[p.id] = `${ORIGEM}-${p.id}`;
      pedidos.push({ ...vindo, id: trocas[p.id] });
    }
  }

  const bloqueios = [...atual.bloqueios];
  for (const o of antigo.bloqueios) {
    if (novos('bloqueio', `${o.data}/${o.inicio}/${o.fim}`) && !bloqueios.some((x) => x.data === o.data && x.inicio === o.inicio && x.fim === o.fim)) bloqueios.push(o);
  }
  return { banco: { ...atual, pedidos, moveis, bloqueios, proximo: Math.max(atual.proximo, antigo.proximo), importados: [...feitos] }, trocas };
}

/** Só depois desta conferência a atualização é dada como pronta. */
export const tudoEntrou = (atual: Banco, antigo: Banco) =>
  antigo.pedidos.every((p) => atual.importados?.includes(chave('pedido', p.id)) && atual.pedidos.some((x) => x.id === p.id || x.id === `${ORIGEM}-${p.id}`));
