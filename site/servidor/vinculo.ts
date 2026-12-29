import type { Banco } from './entrada.ts';

/**
 * O parceiro desta conta. Primeiro vale o cadastro aprovado. Quem a empresa cadastrou à mão é achado pelo celular,
 * que a pessoa já confirmou por código: só vale se for de um parceiro só e ainda não for de outra conta.
 */
export async function parceiroDaConta(banco: Banco, conta: string): Promise<string | null> {
  const um = <T,>(sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v).first<T>();
  const c = await um<{ situacao: string; corpo: string }>('SELECT situacao, corpo FROM candidaturas WHERE conta = ?', conta);
  if (c?.situacao === 'aprovado') {
    const id = (JSON.parse(c.corpo) as { parceiro?: string }).parceiro;
    return id && (await um('SELECT id FROM parceiros WHERE id = ?', id)) ? id : null;
  }
  if (c && c.situacao !== 'recusado') return null;
  const q = await um<{ id: string; n: number }>(
    `SELECT MIN(q.id) AS id, COUNT(*) AS n FROM parceiros q JOIN contas c ON c.celular = q.celular WHERE c.id = ? AND q.celular <> ''
     AND NOT EXISTS (SELECT 1 FROM candidaturas k WHERE k.situacao = 'aprovado' AND instr(k.corpo, q.id) > 0)`, conta);
  return q?.n === 1 ? q.id : null;
}
