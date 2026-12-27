import type { Pedido } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { daGestaoComum, pendencias } from '../dominio/painel';
import { parceiros, useParceiros } from './mundo';

/** Desligado, devolve a lista como veio. */
export async function semParceiros(pedidos: Pedido[]): Promise<Pedido[]> {
  if (!useParceiros.getState().ligado) return pedidos;
  return daGestaoComum((await parceiros.gestaoParceiros.painel()).rede, pedidos);
}
export function usePainel() {
  const consulta = useConsulta(parceiros.gestaoParceiros.painel);
  return { ...consulta, pendentes: consulta.dados ? pendencias(consulta.dados.rede, consulta.dados.pedidos) : [] };
}
