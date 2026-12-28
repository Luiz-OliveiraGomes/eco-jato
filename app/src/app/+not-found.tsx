import { router } from 'expo-router';
import { Tela, Vazio } from '@/ui';

export default function NaoEncontrada() {
  return <Tela voltar><Vazio titulo="Esta tela não existe" acao={{ titulo: 'Ir para o início', onPress: () => router.replace('/') }} /></Tela>;
}
