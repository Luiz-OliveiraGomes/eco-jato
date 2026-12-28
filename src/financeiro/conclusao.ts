import type { Ganho } from '@/parceiros/dominio/ganhos';

export type Papel = 'parceiro' | 'equipe';
export type Desfecho = 'concluido' | 'nao_realizado';
type Fatos = {
  papel: Papel;
  situacao: Desfecho;
  /** O registro ainda não saiu do aparelho. */
  semRede: boolean;
  ganho: Pick<Ganho, 'estado' | 'repasse'> | null;
  /** Só para quem também é da gestão: nulo quando o valor ainda não existe. */
  venda?: number | null;
};
export type FolhaDaConclusao = {
  titulo: string;
  apoio: string | null;
  /** Nulo: não há valor para mostrar. Nunca vira zero. */
  centavos: number | null;
  rotulo: string | null;
  acao: { titulo: string; rota: string };
  comemora: boolean;
};

const doGanho = {
  previsto: ['Repasse previsto', 'Falta o cliente pagar', 'Ver meus ganhos', '/parceiro/ganhos'],
  a_receber: ['A receber', 'Aguardando liberação do pagamento', 'Acompanhar liberação', '/parceiro/ganhos'],
  disponivel: ['Disponível para resgate', null, 'Resgatar', '/parceiro/resgate'],
  pago: ['Repasse pago', null, 'Ver meus ganhos', '/parceiro/ganhos'],
} as const;

/** O que dizer logo depois de encerrar a visita, conforme quem fez e onde o dinheiro está. */
export function folhaDaConclusao({ papel, situacao, semRede, ganho, venda }: Fatos): FolhaDaConclusao {
  const agenda = papel === 'equipe' ? '/equipe' : '/parceiro/agenda';
  const semValor = { centavos: null, rotulo: null, comemora: false };
  if (semRede) return { ...semValor, titulo: situacao === 'concluido' ? 'Conclusão salva neste aparelho' : 'Registro salvo neste aparelho', apoio: 'Aguardando sincronização', acao: { titulo: 'Ver pendências', rota: agenda } };
  if (situacao === 'nao_realizado') return { ...semValor, titulo: 'Visita encerrada', apoio: 'Motivo registrado', acao: papel === 'equipe' ? { titulo: 'Voltar à agenda', rota: agenda } : { titulo: 'Ver meus ganhos', rota: '/parceiro/ganhos' } };
  const titulo = 'Serviço concluído';
  if (papel === 'equipe') {
    if (venda === undefined) return { ...semValor, titulo, apoio: 'Relatório registrado', acao: { titulo: 'Voltar à agenda', rota: agenda } };
    return { titulo, apoio: 'Relatório registrado', centavos: venda, rotulo: venda === null ? 'Valor em análise' : 'Valor do serviço da Eco Jato', comemora: false, acao: { titulo: 'Ver financeiro', rota: '/gestao/financeiro' } };
  }
  if (!ganho || ganho.estado === 'retido') return { ...semValor, titulo, rotulo: 'Valor em análise', apoio: 'A gestão está conferindo', acao: { titulo: 'Acompanhar revisão', rota: '/parceiro/ganhos' } };
  const [rotulo, apoio, nome, rota] = doGanho[ganho.estado];
  return { titulo, apoio, centavos: ganho.repasse, rotulo, acao: { titulo: nome, rota }, comemora: ganho.repasse > 0 };
}
