import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';
import { Icone, fontes, useCores, type NomeIcone } from '@/ui';

const abas: { nome: string; titulo: string; icone: NomeIcone; ativo: NomeIcone }[] = [
  { nome: 'index', titulo: 'Início', icone: 'home-outline', ativo: 'home' },
  { nome: 'casa', titulo: 'Minha Casa', icone: 'sofa-outline', ativo: 'sofa' },
  { nome: 'pedidos', titulo: 'Pedidos', icone: 'clipboard-text-outline', ativo: 'clipboard-text' },
  { nome: 'conta', titulo: 'Conta', icone: 'account-outline', ativo: 'account' },
];

export default function Abas() {
  const cores = useCores();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.acao,
        tabBarInactiveTintColor: cores.suave,
        tabBarStyle: { backgroundColor: cores.superficie, borderTopColor: cores.linha },
        // Quatro abas em 360 px: a letra cresce até onde "Minha Casa" cabe inteira.
        tabBarLabel: ({ color, children }) => (
          <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ color, fontFamily: fontes.corpoMedio, fontSize: 12 }}>{children}</Text>
        ),
        tabBarLabelPosition: 'below-icon',
        sceneStyle: { backgroundColor: cores.fundo },
      }}>
      {abas.map((a) => (
        <Tabs.Screen
          key={a.nome}
          name={a.nome}
          options={{ title: a.titulo, tabBarIcon: ({ focused }) => <Icone nome={focused ? a.ativo : a.icone} cor={focused ? 'acao' : 'suave'} /> }}
        />
      ))}
    </Tabs>
  );
}
