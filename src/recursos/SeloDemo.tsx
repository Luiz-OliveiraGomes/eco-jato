import { router } from 'expo-router';
import { BotaoIcone, Icone, Pressionavel, Texto, espaco, useCores } from '@/ui';

/** Sempre visível nas telas principais: ninguém confunde teste com serviço real. */
export function SeloDemo({ curto }: { curto?: boolean }) {
  const cores = useCores();
  if (curto) return <BotaoIcone testID="selo-demo" icone="flask-outline" cor="palcoSuave" nome="Abrir painel de testes da demonstração" onPress={() => router.push('/demonstracao')} />;
  return (
    <Pressionavel
      testID="selo-demo"
      accessibilityLabel="Demonstração, dados fictícios. Abrir painel de testes"
      onPress={() => router.push('/demonstracao')}
      hitSlop={8}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: espaco.m, borderRadius: 18, backgroundColor: cores.fundoAtencao }}>
      <Icone nome="flask-outline" cor="atencao" tamanho={18} />
      <Texto tipo="apoioForte" cor="atencao" maxFontSizeMultiplier={1.1} numberOfLines={1}>Demonstração</Texto>
    </Pressionavel>
  );
}
