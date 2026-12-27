import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotaoIcone, Texto, espaco, margem, raio, useCores } from '@/ui';

/** Escolha rápida que sobe por cima da tela. Fecha no X, fora dela ou no voltar. */
export function Folha({ aberta, titulo, aoFechar, children, rodape }: { aberta: boolean; titulo: string; aoFechar: () => void; children: ReactNode; rodape?: ReactNode }) {
  const cores = useCores();
  const area = useSafeAreaInsets();
  const reduzido = useReducedMotion();
  return (
    <Modal visible={aberta} transparent statusBarTranslucent navigationBarTranslucent animationType={reduzido ? 'fade' : 'slide'} onRequestClose={aoFechar}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Fechar" onPress={aoFechar} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(9, 41, 43, 0.45)' }} />
        <View accessibilityViewIsModal style={{ maxHeight: '86%', backgroundColor: cores.fundo, borderTopLeftRadius: raio.folha, borderTopRightRadius: raio.folha, paddingTop: espaco.m }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: margem, paddingRight: espaco.p }}>
            <Texto tipo="secao" style={{ flex: 1 }}>{titulo}</Texto>
            <BotaoIcone icone="close" nome="Fechar" onPress={aoFechar} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: margem, paddingTop: espaco.p, gap: espaco.g, paddingBottom: rodape ? espaco.g : area.bottom + espaco.gg }}>{children}</ScrollView>
          {rodape && <View style={{ paddingHorizontal: margem, paddingTop: espaco.p, paddingBottom: area.bottom + espaco.m, gap: espaco.p }}>{rodape}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
