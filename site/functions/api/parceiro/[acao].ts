import { ErroApp } from '@/dominio/erro';
import { responderOpcoes } from '../../../servidor/chamada.ts';
import { enderecoValido } from '../../../servidor/avisos.ts';
import { lerCandidatura, lerIds } from '../../../servidor/candidaturas.ts';
import { codigo, lerAcao, lerPix, texto } from '../../../servidor/ler.ts';
import { atender, type Acoes } from '../../../servidor/porta.ts';

export const onRequestOptions = responderOpcoes;

type Chamada = Parameters<Acoes[string]>[0];
/** Só quem teve o cadastro aprovado. `quem`: o parceiro desta conta, nunca o que vier na chamada. */
const daRede = (acao: (c: Chamada, quem: string, id: string) => Promise<unknown>) => async (c: Chamada) => {
  const quem = await c.pedidos.parceiro.daConta(c.eu().id);
  if (!quem) throw new ErroApp('NAO_ENCONTRADO');
  return acao(c, quem, codigo(c.corpo.id));
};

/** O cadastro de quem quer ser parceiro e, depois de aprovado, os pedidos e a agenda. Cada um só mexe no seu. */
export const onRequestPost = atender({
  cadastro: async ({ candidaturas, pedidos, eu }) => {
    const meu = await candidaturas.minha(eu().id);
    return { cadastro: (!meu || meu.situacao === 'recusado' ? await pedidos.parceiro.cadastroDe(eu().id) : null) ?? meu };
  },
  prova: async ({ candidaturas, eu, corpo }) => candidaturas.guardarProva(eu().id, codigo(corpo.id), corpo.tipo, typeof corpo.corpo === 'string' ? corpo.corpo : ''),
  enviar: async ({ candidaturas, eu, corpo }) => {
    // Sem o aceite, o documento não pode ser usado nem para conferir.
    const dados = lerCandidatura(corpo.aceite === true ? corpo.dados : null);
    return { cadastro: await candidaturas.enviar(eu().id, dados, lerIds(corpo.provas)) };
  },
  inicio: daRede(({ pedidos }, quem) => pedidos.parceiro.inicio(quem)),
  aceitar: daRede(({ pedidos, corpo }, quem, id) => pedidos.parceiro.aceitar(quem, id, codigo(corpo.convite))),
  recusar: daRede(({ pedidos, corpo }, quem, id) => pedidos.parceiro.recusar(quem, id, codigo(corpo.convite), texto(corpo.motivo, 120))),
  desistir: daRede(({ pedidos, corpo }, quem, id) => pedidos.parceiro.desistir(quem, id, texto(corpo.motivo, 120))),
  pausar: daRede(({ pedidos, corpo }, quem) => pedidos.parceiro.pausar(quem, corpo.pausado === true)),
  'fechar-dia': daRede(async ({ pedidos, corpo }, quem) => pedidos.parceiro.fecharDia(quem, texto(corpo.data, 10), corpo.fechado === true)),
  registrar: daRede(async ({ pedidos, corpo }, quem) => pedidos.parceiro.registrar(quem, lerAcao(corpo.acao, new Date()))),
  pix: daRede(({ pedidos, corpo }, quem) => pedidos.parceiro.guardarPix(quem, lerPix(corpo))),
  resgatar: daRede(({ pedidos, corpo }, quem) => pedidos.parceiro.resgatar(quem, codigo(corpo.chave), Number.isInteger(corpo.centavos) ? (corpo.centavos as number) : 0)),
  resgate: daRede(({ pedidos }, quem, id) => pedidos.parceiro.resgate(quem, id)),
  aparelho: daRede(async ({ avisos, eu, corpo }, quem) => {
    if (!enderecoValido(corpo.endereco)) throw new ErroApp('NAO_ENCONTRADO');
    await avisos.guardar(eu().id, quem, corpo.endereco);
  }),
  'tirar-aparelho': async ({ avisos, eu, corpo }) => { if (enderecoValido(corpo.endereco)) await avisos.tirar(eu().id, corpo.endereco); },
  foto: daRede(({ pedidos, corpo }, quem, id) => pedidos.parceiro.guardarFoto(quem, codigo(corpo.pedido), id, typeof corpo.corpo === 'string' ? corpo.corpo : '')),
  'ver-foto': daRede(async ({ pedidos }, quem, id) => ({ corpo: await pedidos.parceiro.foto(quem, id) })),
});
