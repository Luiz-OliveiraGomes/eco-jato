import { Tabs } from 'expo-router/js-tabs';
import { BarraAbas, abas } from '@/recursos/BarraAbas';
import { useCores } from '@/ui';

export default function Abas() {
  const cores = useCores();
  return (
    <Tabs tabBar={(p) => <BarraAbas {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: cores.fundo } }}>
      {abas.map((a) => <Tabs.Screen key={a.nome} name={a.nome} options={{ title: a.titulo }} />)}
    </Tabs>
  );
}
