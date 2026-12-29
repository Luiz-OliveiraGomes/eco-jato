import { useConsulta } from '@/estado/consulta';
import { pendencias } from '../dominio/painel';
import { parceiros } from './mundo';

export function usePainel() {
  const consulta = useConsulta(parceiros.gestaoParceiros.painel);
  return { ...consulta, pendentes: consulta.dados ? pendencias(consulta.dados.rede, consulta.dados.pedidos) : [] };
}
