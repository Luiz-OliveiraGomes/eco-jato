import { folhaDaConclusao } from '../conclusao';

const ganho = (estado: 'previsto' | 'a_receber' | 'retido' | 'disponivel', repasse = 24000) => ({ estado, repasse });
const parceiro = { papel: 'parceiro', situacao: 'concluido', semRede: false } as const;

test('cliente ainda não pagou: previsto, sem botão de resgatar', () => {
  expect(folhaDaConclusao({ ...parceiro, ganho: ganho('previsto') })).toMatchObject({ centavos: 24000, rotulo: 'Repasse previsto', acao: { titulo: 'Ver meus ganhos', rota: '/parceiro/ganhos' }, comemora: true });
});
test('pago e ainda preso: a receber', () => {
  expect(folhaDaConclusao({ ...parceiro, ganho: ganho('a_receber') })).toMatchObject({ rotulo: 'A receber', acao: { titulo: 'Acompanhar liberação' } });
});
test('só o valor deste serviço, já livre, abre o resgate', () => {
  expect(folhaDaConclusao({ ...parceiro, ganho: ganho('disponivel') }).acao).toEqual({ titulo: 'Resgatar', rota: '/parceiro/resgate' });
});
test('em revisão ou desconhecido nunca vira zero nem comemoração', () => {
  for (const g of [ganho('retido'), null]) expect(folhaDaConclusao({ ...parceiro, ganho: g })).toMatchObject({ centavos: null, rotulo: 'Valor em análise', comemora: false });
});
test('valor zero ou negativo não comemora', () => {
  expect(folhaDaConclusao({ ...parceiro, ganho: ganho('previsto', 0) }).comemora).toBe(false);
});
test('sem rede não fala em dinheiro', () => {
  expect(folhaDaConclusao({ ...parceiro, semRede: true, ganho: null })).toMatchObject({ titulo: 'Conclusão salva neste aparelho', rotulo: null, centavos: null });
});
test('visita não realizada', () => {
  expect(folhaDaConclusao({ ...parceiro, situacao: 'nao_realizado', ganho: ganho('a_receber', 3000) })).toMatchObject({ titulo: 'Visita encerrada', centavos: null });
});
test('equipe não vê valor; quem também é gestão vê a venda da empresa', () => {
  const equipe = { papel: 'equipe', situacao: 'concluido', semRede: false, ganho: null } as const;
  expect(folhaDaConclusao(equipe)).toMatchObject({ centavos: null, rotulo: null, apoio: 'Relatório registrado' });
  expect(folhaDaConclusao({ ...equipe, venda: 30000 })).toMatchObject({ centavos: 30000, rotulo: 'Valor do serviço da Eco Jato', acao: { rota: '/gestao/financeiro' } });
});
