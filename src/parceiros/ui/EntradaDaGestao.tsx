import { router, type Href } from 'expo-router';
import { Cartao, Divisor, Linha } from '@/ui';
import { usePainel } from '../estado/gestao';

export function EntradaDaGestao() {
  const { pendentes, dados } = usePainel();
  return (
    <Cartao>
      <Linha testID="gestao-parceiros" icone="account-group-outline" titulo="Parceiros" apoio={!dados ? 'Carregando' : pendentes.length ? `${pendentes.length} para resolver` : 'Tudo em dia'} onPress={() => router.push('/gestao/parceiros' as Href)} />
      <Divisor />
      <Linha testID="gestao-financeiro" icone="cash-multiple" titulo="Financeiro" apoio="Vendas, comissão e repasses" onPress={() => router.push('/gestao/financeiro' as Href)} />
    </Cartao>
  );
}
