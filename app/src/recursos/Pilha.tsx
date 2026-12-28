import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { useCores } from '@/ui';

export function Pilha() {
  const cores = useCores();
  const reduzido = useReducedMotion();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cores.fundo }, animation: reduzido ? 'fade' : 'slide_from_right', animationDuration: 240 }} />;
}
