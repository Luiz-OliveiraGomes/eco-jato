import { useConsulta } from '@/estado/consulta';
import { parceiros, useParceiros } from './mundo';

export function useMeuTrabalho() {
  const eu = useParceiros((s) => s.eu);
  const consulta = useConsulta(() => parceiros.parceiro.inicio(eu), eu);
  // Ao trocar de pessoa, nada da anterior continua na tela.
  return { ...consulta, dados: consulta.dados?.eu.id === eu ? consulta.dados : null, id: eu };
}
