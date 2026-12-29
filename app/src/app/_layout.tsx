import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { apagarArquivos, servidor } from '@/estado/servidor';
import '@/parceiros/estado/mundo';
import { useAvisosDoCelular } from '@/parceiros/estado/avisos';
import { Abertura } from '@/recursos/Abertura';
import { useCores } from '@/ui';

void SplashScreen.preventAutoHideAsync();

export default function Raiz() {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const [prontas, falha] = useFonts({ BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold, Figtree_400Regular, Figtree_600SemiBold });
  const pronto = prontas || !!falha;
  const [abrindo, setAbrindo] = useState(true);
  useAvisosDoCelular();

  useEffect(() => {
    if (pronto) void SplashScreen.hideAsync();
  }, [pronto]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(cores.palco);
  }, [cores.palco]);
  useEffect(() => {
    servidor.demo.limparFotos().then(apagarArquivos, () => undefined);
  }, []);

  if (!pronto) return null;
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: cores.fundo },
          animation: reduzido ? 'fade' : 'slide_from_right',
          animationDuration: 240,
        }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
      </Stack>
      {abrindo && <Abertura aoFim={() => setAbrindo(false)} />}
    </>
  );
}
