import type { Dia } from '@/dominio/agenda';
import { duracaoMinutos, estimar } from '@/dominio/estimativa';
import type { Pedido, Rascunho, Valor } from '@/dominio/tipos';
import { servidor, useTabela } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { acharBairro, bairroPadrao, naoServePor, precoDasPecas } from '../dominio/regras';
import { parceiros, useBusca, useParceiros, type EscolhaFeita } from './mundo';

/** Ponto de partida da busca: bairro escolhido, bairro do pedido ou o centro da demonstração. */
export function useOnde() {
  const escolhido = useBusca((s) => s.bairro);
  const { bairro, cidade } = useRascunho((s) => s.rascunho.endereco);
  const doPedido = acharBairro(bairro, cidade);
  const onde = (escolhido && acharBairro(escolhido.nome, escolhido.cidade)) ?? doPedido ?? bairroPadrao;
  return { onde, conhecido: !!doPedido };
}
export const escolhaServe = (e: EscolhaFeita | null, r: Rascunho) => !!e && (e.modo === 'eco' || !naoServePor(e, r.endereco, r.pecas));

const ondeDe = (r: Rascunho) => {
  const b = acharBairro(r.endereco.bairro, r.endereco.cidade) ?? bairroPadrao;
  return { bairro: b.nome, cidade: b.cidade, pecas: r.pecas };
};
const diasDaEscolha = (r: Rascunho, e: EscolhaFeita | null): Promise<Dia[]> =>
  e?.modo === 'escolhido' ? parceiros.procura.dias(e.parceiroId, duracaoMinutos(r.pecas)) : parceiros.procura.diasDaEco(ondeDe(r));

/** Os três pontos em que o pedido muda com a opção ligada. Desligada, tudo segue como sempre. */
export function useAgendaDoPedido(r: Rascunho) {
  const ligado = useParceiros((s) => s.ligado);
  const escolha = useParceiros((s) => s.escolha);
  if (!ligado) return undefined;
  return { chave: escolha?.modo === 'escolhido' ? escolha.parceiroId : 'eco', buscar: () => diasDaEscolha(r, escolha) };
}
export function useValorDoPedido(r: Rascunho): Valor {
  const tabela = useTabela();
  const ligado = useParceiros((s) => s.ligado);
  const escolha = useParceiros((s) => s.escolha);
  if (!ligado || !r.pecas.length) return estimar(r.pecas, tabela);
  return { tipo: 'definido', centavos: precoDasPecas(r.pecas, escolha?.modo === 'escolhido' ? escolha.fator : 1), origem: 'exemplo' };
}
export function horarioAindaLivre(r: Rascunho): Promise<boolean> {
  const { ligado, escolha } = useParceiros.getState();
  const h = r.horario!;
  if (!ligado) return servidor.cliente.horarioLivre(h, duracaoMinutos(r.pecas));
  return diasDaEscolha(r, escolha).then((dias) => dias.some((d) => d.data === h.data && d.janelas.some((j) => j.inicio === h.inicio)));
}
export function enviarPedido(r: Rascunho, tabela: ReturnType<typeof useTabela>): Promise<Pedido> {
  const { ligado, escolha } = useParceiros.getState();
  if (!ligado) return servidor.cliente.enviar(r, tabela);
  return parceiros.procura.enviar(r, escolha?.modo === 'escolhido' ? { modo: 'escolhido', parceiroId: escolha.parceiroId } : { modo: 'eco' });
}
