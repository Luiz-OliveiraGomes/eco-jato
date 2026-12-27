import { router, type Href } from 'expo-router';
import { novaPeca } from '@/dominio/catalogo';
import { guardarPeca, proximaEtapa, type Etapa } from '@/dominio/rascunho';
import type { Peca, TipoPeca } from '@/dominio/tipos';
import { novoId } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { useParceiros } from '@/parceiros/estado/mundo';
import { escolhaServe } from '@/parceiros/estado/pedido';

const telas: Record<Etapa, Href> = {
  pecas: '/pedir/pecas', local: '/pedir/local', fotos: '/pedir/fotos',
  horario: '/pedir/horario', contato: '/pedir/contato', revisao: '/pedir/revisao',
};
export const passos = { total: 6, pecas: 1, local: 2, fotos: 3, horario: 4, contato: 5, revisao: 6 };

export function montarPeca(tipo: TipoPeca, mais: Partial<Peca> = {}) {
  useRascunho.getState().editar({ ...novaPeca(tipo, novoId()), ...mais });
  router.push('/pedir/peca');
}
export function corrigirPeca(peca: Peca) {
  useRascunho.getState().editar(peca);
  router.push('/pedir/peca');
}

/** Quem veio da revisão volta para ela; quem está montando segue em frente. */
export function avancar(daRevisao: boolean, seguinte: Etapa) {
  if (daRevisao && router.canGoBack()) router.back();
  // Na demonstração de parceiros, antes do horário vem quem vai atender.
  else router.push(seguinte === 'horario' && useParceiros.getState().ligado ? '/pedir/quem' : telas[seguinte]);
}
export const continuarPedido = () => {
  const r = useRascunho.getState().rascunho;
  // Retoma pela lista quando ainda há peças a completar; senão, na etapa que falta.
  const { ligado, escolha } = useParceiros.getState();
  const etapa = proximaEtapa(r);
  router.push(ligado && !escolhaServe(escolha, r) && ['horario', 'contato', 'revisao'].includes(etapa) ? '/pedir/quem' : telas[etapa]);
};

/** Repete as peças de um pedido antigo, sem fotos nem manchas daquela vez. */
export function repetirPecas(pecas: Peca[]) {
  const novas = pecas.map(({ tipo, opcoes, quantidade, movelId, descricao }) => ({
    ...novaPeca(tipo, novoId()), opcoes, quantidade, movelId, descricao: tipo === 'outro' ? descricao : '',
  }));
  useRascunho.getState().alterar((r) => novas.reduce(guardarPeca, r));
  router.push('/pedir/pecas');
}
