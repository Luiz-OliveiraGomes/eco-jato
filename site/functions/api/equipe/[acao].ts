import { ErroApp } from '@/dominio/erro';
import { responderOpcoes } from '../../../servidor/chamada.ts';
import { codigo, lerAcao, texto } from '../../../servidor/ler.ts';
import { atender, type Acoes } from '../../../servidor/porta.ts';

export const onRequestOptions = responderOpcoes;

type Chamada = Parameters<Acoes[string]>[0];
/** Quem não é da equipe recebe a mesma resposta de uma página que não existe. */
const daEquipe = (acao: (c: Chamada) => Promise<unknown>) => async (c: Chamada) => {
  if (!c.eu().equipe) throw new ErroApp('NAO_ENCONTRADO');
  return acao(c);
};

export const onRequestPost = atender({
  agenda: daEquipe(({ pedidos, corpo }) => pedidos.equipe.agenda(texto(corpo.data, 10))),
  registrar: daEquipe(async ({ pedidos, corpo }) => pedidos.equipe.registrar(lerAcao(corpo.acao, new Date()))),
  foto: daEquipe(({ pedidos, corpo }) => pedidos.equipe.guardarFoto(codigo(corpo.pedido), codigo(corpo.id), typeof corpo.corpo === 'string' ? corpo.corpo : '')),
  'ver-foto': daEquipe(async ({ pedidos, corpo }) => ({ corpo: await pedidos.equipe.foto(codigo(corpo.id)) })),
});
