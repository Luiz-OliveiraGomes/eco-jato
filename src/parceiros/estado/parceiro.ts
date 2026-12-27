import { projetar } from '@/dominio/equipe';
import { useConsulta } from '@/estado/consulta';
import { useGuardado, type MeuTrabalho } from './guardado';
import { parceiros, useParceiros, useVisitas } from './mundo';

/** Convites, agenda e ganhos de quem está em uso. Sem conexão, mostra o que já estava no aparelho. */
export function useMeuTrabalho() {
  const eu = useParceiros((s) => s.eu);
  const guardado = useGuardado((s) => s.dados);
  const fila = useVisitas((s) => s.fila);
  const consulta = useConsulta(async () => {
    const dados = await parceiros.parceiro.inicio(eu);
    useGuardado.setState({ dados });
    const v = useVisitas.getState();
    // Com registro na fila, a cópia do aparelho está mais nova que o servidor.
    if (!v.fila.length) v.guardarCopia('todas', dados.servicos.filter((s) => s.atribuicao.vez === 'confirmado' || s.atribuicao.vez === 'encerrado').map((s) => s.pedido));
    return dados;
  }, eu);
  // Ao trocar de pessoa, nada da anterior continua na tela.
  const fonte = [consulta.dados, consulta.erro ? guardado : null].find((d) => d?.eu.id === eu) ?? null;
  const dados: MeuTrabalho | null = fonte && fila.length ? { ...fonte, servicos: fonte.servicos.map((s) => ({ ...s, pedido: projetar([s.pedido], fila)[0] })) } : fonte;
  return { ...consulta, dados, id: eu };
}
