import { ErroApp } from '@/dominio/erro';
import type { PrecoDado } from '@/dominio/precos';
import type { Situacao } from '@/dominio/tipos';
import { responderOpcoes } from '../../../servidor/chamada.ts';
import { codigo, lerFicha, lista, objeto, texto } from '../../../servidor/ler.ts';
import { atender, type Acoes } from '../../../servidor/porta.ts';

export const onRequestOptions = responderOpcoes;

type Chamada = Parameters<Acoes[string]>[0];
/** Quem não é da empresa recebe a mesma resposta de uma página que não existe. */
const daEmpresa = (acao: (c: Chamada, conta: string, id: string) => Promise<unknown>) => async (c: Chamada) => {
  const eu = c.eu();
  if (!eu.gestao) throw new ErroApp('NAO_ENCONTRADO');
  return acao(c, eu.id, codigo(c.corpo.id));
};
const lerPrecos = (v: unknown): Record<string, PrecoDado> => {
  const precos: Record<string, PrecoDado> = {};
  for (const [k, x] of Object.entries(objeto(v)).slice(0, 20)) if (codigo(k) && (x === 'cortesia' || (Number.isInteger(x) && (x as number) > 0 && (x as number) < 10_000_000))) precos[k] = x as PrecoDado;
  return precos;
};

export const onRequestPost = atender({
  lista: daEmpresa(({ pedidos }, eu) => pedidos.gestao.lista(eu)),
  confirmar: daEmpresa(({ pedidos }, eu, id) => pedidos.gestao.confirmar(eu, id)),
  valor: daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.mandarValor(eu, id, lerPrecos(corpo.precos), (Array.isArray(corpo.combo) ? corpo.combo.slice(0, 20) : []).map(codigo).filter(Boolean))),
  cancelar: daEmpresa(({ pedidos }, eu, id) => pedidos.gestao.cancelar(eu, id)),
  responder: daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.responderAjuda(eu, id, codigo(corpo.ajuda))),
  divergencia: daEmpresa(({ pedidos, corpo }, eu, id) => {
    const centavos = corpo.decisao === 'manter' ? null : corpo.centavos;
    if (centavos !== null && !(Number.isInteger(centavos) && (centavos as number) > 0 && (centavos as number) < 10_000_000)) throw new ErroApp('VALOR_PENDENTE');
    return pedidos.gestao.decidirDivergencia(eu, id, centavos as number | null);
  }),
  avancar: daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.avancar(eu, id, String(corpo.para) as Situacao)),
  'parceiro-respondeu': daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.responderPeloParceiro(eu, id, corpo.sim === true)),
  'parceiro-desistiu': daEmpresa(({ pedidos }, eu, id) => pedidos.gestao.parceiroDesistiu(eu, id)),
  candidatos: daEmpresa(({ pedidos }, eu, id) => pedidos.gestao.candidatos(eu, id)),
  chamar: daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.chamarParceiro(eu, id, codigo(corpo.parceiro))),
  'nossa-equipe': daEmpresa(({ pedidos }, eu, id) => pedidos.gestao.nossaEquipe(eu, id)),
  parceiros: daEmpresa(({ pedidos }, eu) => pedidos.gestao.parceiros(eu)),
  'parceiro-salvar': daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.salvarParceiro(eu, id, lerFicha(corpo.ficha), corpo.retrato === null ? null : typeof corpo.retrato === 'string' ? corpo.retrato : '')),
  'parceiro-pausar': daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.pausarParceiro(eu, id, corpo.pausado === true)),
  'parceiro-apagar': daEmpresa(({ pedidos }, _, id) => pedidos.gestao.apagarParceiro(id)),
  pagamentos: daEmpresa(({ pedidos }, eu) => pedidos.gestao.pagamentos(eu)),
  pagar: daEmpresa(({ pedidos, corpo }, eu, id) => pedidos.gestao.responderResgate(eu, id, corpo.pago === true, texto(corpo.motivo, 120))),
  'liberar-ida': daEmpresa(({ pedidos }, eu, id) => pedidos.gestao.liberarIda(eu, id)),
  exclusoes: daEmpresa(({ exclusoes }) => exclusoes.todas()),
  excluir: daEmpresa(({ exclusoes }, eu, id) => exclusoes.excluir(eu, id)),
  manter: daEmpresa(({ exclusoes }, _, id) => exclusoes.manter(id)),
  candidaturas: daEmpresa(({ candidaturas }) => candidaturas.todas()),
  'candidatura-foto': daEmpresa(async ({ candidaturas }, _, id) => ({ corpo: await candidaturas.prova(id) })),
  'candidatura-decidir': daEmpresa(({ candidaturas, corpo, eu }, _, id) => candidaturas.decidir(eu(), id, corpo.versao, corpo.para, texto(corpo.motivo, 200), lista(corpo.conferido, 10))),
  receber: daEmpresa(({ pedidos, corpo }, _, id) => pedidos.gestao.receber(id, corpo.meio === 'pix' || corpo.meio === 'cartao' ? corpo.meio : null)),
});
