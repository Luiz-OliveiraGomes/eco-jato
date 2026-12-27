import { router, type Href } from 'expo-router';
import { Cartao, Linha } from '@/ui';
import { usePainel } from '../estado/gestao';
import { useParceiros } from '../estado/mundo';

function Entrada() {
  const { pendentes, dados } = usePainel();
  return (
    <Cartao>
      <Linha testID="gestao-parceiros" icone="account-group-outline" titulo="Parceiros" apoio={!dados ? 'Carregando' : pendentes.length ? `${pendentes.length} para resolver` : 'Tudo em dia'} onPress={() => router.push('/gestao/parceiros' as Href)} />
    </Cartao>
  );
}
/** Não existe quando a demonstração de parceiros está desligada. */
export const EntradaDaGestao = () => (useParceiros((s) => s.ligado) ? <Entrada /> : null);
