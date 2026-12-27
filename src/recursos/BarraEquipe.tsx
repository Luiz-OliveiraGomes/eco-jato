import { useEquipe, type LojaDeVisitas } from '@/estado/equipe';
import { Aviso } from '@/ui';

/** Diz a verdade sobre o que ainda está só no aparelho. */
export function BarraEquipe({ usarLoja = useEquipe }: { usarLoja?: LojaDeVisitas }) {
  const { fila, enviando, recusadas, sincronizar, limparRecusadas } = usarLoja();
  return (
    <>
      {fila.length > 0 && !enviando && (
        <Aviso
          tom="atencao" icone="cloud-off-outline"
          texto={fila.length === 1 ? '1 registro guardado no aparelho, ainda não enviado.' : `${fila.length} registros guardados no aparelho, ainda não enviados.`}
          acao={{ titulo: 'Enviar agora', onPress: () => void sincronizar() }}
        />
      )}
      {recusadas > 0 && (
        <Aviso tom="erro" texto="O pedido mudou na gestão e um registro não valeu. Confira a etapa." acao={{ titulo: 'Entendi', onPress: limparRecusadas }} />
      )}
    </>
  );
}
