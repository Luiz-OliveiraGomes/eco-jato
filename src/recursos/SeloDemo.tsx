import { router } from 'expo-router';
import { BotaoIcone } from '@/ui';

/** Troca entre cliente, gestão, equipe e parceiro no mesmo aparelho, enquanto o acesso com senha não existe. */
export function SeloDemo() {
  return <BotaoIcone testID="selo-demo" icone="account-switch-outline" cor="palcoSuave" nome="Trocar de perfil" onPress={() => router.push('/demonstracao')} />;
}
