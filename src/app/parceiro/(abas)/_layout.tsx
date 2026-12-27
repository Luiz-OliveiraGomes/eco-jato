import { Tabs } from 'expo-router/js-tabs';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { BarraAbas, type Aba } from '@/recursos/BarraAbas';
import { useCores } from '@/ui';

const itens: Aba[] = [
  { nome: 'index', titulo: 'Hoje', icone: 'white-balance-sunny', ativo: 'white-balance-sunny' },
  { nome: 'agenda', titulo: 'Agenda', icone: 'calendar-blank-outline', ativo: 'calendar-blank' },
  { nome: 'ganhos', titulo: 'Ganhos', icone: 'wallet-outline', ativo: 'wallet' },
  { nome: 'perfil', titulo: 'Perfil', icone: 'account-outline', ativo: 'account' },
];
function Abas() {
  const cores = useCores();
  const { dados } = useMeuTrabalho();
  const comAviso = itens.map((a) => (a.nome === 'index' ? { ...a, aviso: dados?.convites.length } : a));
  return (
    <Tabs tabBar={(p) => <BarraAbas {...p} itens={comAviso} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: cores.fundo } }}>
      {itens.map((a) => <Tabs.Screen key={a.nome} name={a.nome} options={{ title: a.titulo }} />)}
    </Tabs>
  );
}
export default soComParceiros(Abas);
