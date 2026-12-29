import { ErroApp } from '@/dominio/erro';
import type { Pedido } from '@/dominio/tipos';
import type { Atribuicao, Parceiro } from '@/parceiros/dominio/tipos';
import type { BancoDePedidos } from './pedidos.ts';
import { parceiroDaConta } from './vinculo.ts';

type Dep = { banco: BancoDePedidos };
export type PedidoDeExclusao = {
  id: string; nome: string; celular: string; pedidaEm: string; /** Quantos pedidos já fez. */ pedidos: number;
  /** O que impede de excluir agora. */
  visitasAbertas: number; aReceber: number; parceiro: { nome: string; visitas: number; /** Em centavos: no saldo ou em resgate. */ saldo: number; /** Fez o serviço e o cliente ainda não pagou. */ pendentes: number } | null; emAnalise: boolean;
};
type Conta = { id: string; nome: string | null; celular: string | null; exclusao: number };
type LinhaDoPedido = { id: string; aberto: number; corpo: string; recebido: string | null };

/** Quem pediu para sair. A empresa confere o que está em aberto e só então apaga. */
export function criarExclusoes({ banco }: Dep) {
  const comando = (sql: string, ...v: unknown[]) => banco.prepare(sql).bind(...v);
  const ler = async <T,>(sql: string, ...v: unknown[]) => ((await banco.batch([comando(sql, ...v)]))[0] as { results: T[] }).results;

  async function situacao(c: Conta) {
    const pedidos = await ler<LinhaDoPedido>('SELECT id, aberto, corpo, recebido FROM pedidos WHERE conta = ?', c.id);
    const [cadastro] = await ler<{ situacao: string; corpo: string }>('SELECT situacao, corpo FROM candidaturas WHERE conta = ?', c.id);
    const id = await parceiroDaConta(banco, c.id);
    const [linha] = id ? await ler<{ corpo: string }>('SELECT corpo FROM parceiros WHERE id = ?', id) : [];
    const parceiro = linha ? (JSON.parse(linha.corpo) as Parceiro) : null;
    const deles = parceiro ? await ler<{ aberto: number; recebido: string | null; corpo: string; rede: string }>('SELECT p.aberto, p.recebido, p.corpo, a.corpo AS rede FROM atribuicoes a JOIN pedidos p ON p.id = a.pedido WHERE instr(a.corpo, ?) > 0', parceiro.id) : [];
    const [{ saldo }] = await ler<{ saldo: number }>('SELECT COALESCE((SELECT SUM(centavos) FROM livro WHERE parceiro = ?), 0) - COALESCE((SELECT SUM(l.centavos) FROM livro l JOIN resgates r ON l.origem = \'resgate:\' || r.id WHERE r.parceiro = ? AND r.aberto = 1), 0) AS saldo', id ?? '', id ?? '');
    const resumo: PedidoDeExclusao = {
      id: c.id, nome: c.nome ?? 'Sem nome', celular: c.celular ?? '', pedidaEm: new Date(c.exclusao).toISOString(), pedidos: pedidos.length,
      visitasAbertas: pedidos.filter((p) => p.aberto).length, aReceber: pedidos.filter((p) => !p.recebido && (JSON.parse(p.corpo) as Pedido).situacao === 'concluido').length,
      parceiro: parceiro && { nome: parceiro.nome, visitas: deles.filter((x) => x.aberto).length, saldo, pendentes: deles.filter((x) => !x.recebido && (JSON.parse(x.corpo) as Pedido).situacao === 'concluido' && (JSON.parse(x.rede) as Atribuicao).parceiroId === parceiro.id).length }, emAnalise: cadastro?.situacao === 'em_analise',
    };
    return { resumo, pedidos, parceiro, trabalhou: deles.length > 0 };
  }
  const pediram = (id = '') => ler<Conta>('SELECT id, nome, celular, exclusao FROM contas WHERE exclusao IS NOT NULL AND (? = ? OR id = ?) ORDER BY exclusao', id, '', id);

  return {
    async todas() {
      const l: PedidoDeExclusao[] = [];
      for (const c of await pediram()) l.push((await situacao(c)).resumo);
      return l;
    },
    /** Sai tudo que identifica a pessoa. Dos pedidos antigos ficam valor, data, peças e bairro, para as contas da empresa. */
    async excluir(dono: string, id: string) {
      const [{ versao }] = await ler<{ versao: number }>('SELECT versao FROM trava WHERE id = ?', 1);
      const [c] = await pediram(id);
      if (!c || !id) throw new ErroApp('NAO_ENCONTRADO');
      const { resumo: r, pedidos, parceiro, trabalhou } = await situacao(c);
      if (c.id === dono || r.visitasAbertas || r.aReceber || r.parceiro?.visitas || r.parceiro?.saldo || r.parceiro?.pendentes) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
      const limpos = pedidos.map((l): [string, Pedido] => {
        const p = JSON.parse(l.corpo) as Pedido;
        return [l.id, {
          ...p, contato: { nome: 'Conta excluída', celular: '' }, endereco: { ...p.endereco, cep: '', rua: '', numero: '', complemento: '' }, ajudas: [],
          pecas: p.pecas.map((x) => ({ ...x, fotos: [], descricao: '' })), execucao: { ...p.execucao, observacao: '', fotos: [] },
        }];
      });
      try {
        await banco.batch([
          // Pedido novo no meio do caminho muda a versão, e então nada desta lista é gravado.
          comando('UPDATE trava SET versao = CASE WHEN versao = ? THEN versao + 1 ELSE NULL END WHERE id = 1', versao),
          ...limpos.map(([pedido, p]) => comando('UPDATE pedidos SET corpo = ? WHERE id = ?', JSON.stringify(p), pedido)),
          comando('DELETE FROM fotos WHERE conta = ? OR pedido IN (SELECT id FROM pedidos WHERE conta = ?)', id, id),
          ...(parceiro && trabalhou ? [comando('UPDATE parceiros SET celular = ?, corpo = ? WHERE id = ?', '', JSON.stringify({ ...parceiro, nome: 'Parceiro que saiu', sobre: '', foto: undefined, portfolio: [], pausado: true, situacao: 'suspenso' }), parceiro.id)] : []),
          ...(parceiro && !trabalhou ? [comando('DELETE FROM parceiros WHERE id = ?', parceiro.id)] : []),
          ...(parceiro ? [comando('DELETE FROM recebedores WHERE parceiro = ?', parceiro.id), comando(`UPDATE resgates SET corpo = json_set(corpo, '$.destino.titular', '', '$.destino.chave', '') WHERE parceiro = ?`, parceiro.id)] : []),
          ...(parceiro?.foto ? [comando('DELETE FROM retratos WHERE id = ?', parceiro.foto)] : []),
          ...['provas', 'candidaturas', 'moveis', 'redes', 'bilhetes', 'sessoes', 'aparelhos'].map((t) => comando(`DELETE FROM ${t} WHERE conta = ?`, id)),
          comando('DELETE FROM contas WHERE id = ?', id),
        ]);
      } catch (e) { throw /trava\.versao/.test(String((e as Error)?.message)) ? new ErroApp('SEM_CONEXAO') : e; }
    },
    /** A pessoa mudou de ideia. */
    manter: (id: string) => comando('UPDATE contas SET exclusao = NULL WHERE id = ?', id).run(),
  };
}
