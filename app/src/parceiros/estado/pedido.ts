import type { Dia } from '@/dominio/agenda';
import { duracaoMinutos } from '@/dominio/estimativa';
import { ErroApp } from '@/dominio/erro';
import type { Pedido, Rascunho, Valor } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { useRascunho } from '@/estado/rascunho';
import { enviaPedido } from '@/estado/servidor';
import { acharBairro, bairroPadrao, naoServePor, precoDasPecas } from '../dominio/regras';
import { parceiros, useBusca, useParceiros, type EscolhaFeita } from './mundo';

/** Ponto de partida da busca: bairro escolhido, bairro do pedido ou o centro da região. */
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

/** Alguém da rede atende este bairro e estas peças? Nulo enquanto não se sabe. */
export function useTemQuemAtenda(r: Rascunho) {
  const onde = ondeDe(r);
  return useConsulta(() => parceiros.procura.temQuemAtenda(onde), `${onde.bairro}${onde.cidade}${r.pecas.map((p) => p.tipo).join()}`);
}
export function useAgendaDoPedido(r: Rascunho) {
  const escolha = useParceiros((s) => s.escolha);
  return { chave: escolha?.modo === 'escolhido' ? escolha.parceiroId : 'eco', buscar: () => diasDaEscolha(r, escolha) };
}
/** Pedido da equipe própria não tem tabela aprovada: o valor vem da gestão. */
export function useValorDoPedido(r: Rascunho): Valor {
  const escolha = useParceiros((s) => s.escolha);
  const { dados: temAlguem } = useTemQuemAtenda(r);
  if (!r.pecas.length || (escolha?.modo !== 'escolhido' && !temAlguem)) return { tipo: 'sob_consulta' };
  return { tipo: 'definido', centavos: precoDasPecas(r.pecas, escolha?.modo === 'escolhido' ? escolha.fator : 1), origem: 'exemplo' };
}
export function horarioAindaLivre(r: Rascunho): Promise<boolean> {
  const h = r.horario!;
  return diasDaEscolha(r, useParceiros.getState().escolha).then((dias) => dias.some((d) => d.data === h.data && d.janelas.some((j) => j.inicio === h.inicio)));
}
export async function enviarPedido(r: Rascunho): Promise<Pedido> {
  if (!enviaPedido) throw new ErroApp('SEM_SERVIDOR');
  const { escolha } = useParceiros.getState();
  return parceiros.procura.enviar(r, escolha?.modo === 'escolhido' ? { modo: 'escolhido', parceiroId: escolha.parceiroId } : { modo: 'eco' });
}
