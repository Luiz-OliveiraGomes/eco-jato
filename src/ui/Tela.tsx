import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotaoIcone } from './Botao';
import { Costura } from './Costura';
import { Texto } from './Texto';
import { espaco, margem, useCores } from './tema';

type Props = {
  titulo?: string;
  voltar?: boolean | (() => void);
  passo?: { atual: number; total: number };
  direita?: ReactNode;
  topo?: ReactNode;
  rodape?: ReactNode;
  atualizar?: { ocupado: boolean; onRefresh: () => void };
  aba?: boolean;
  children: ReactNode;
};

/** Moldura de todas as telas: topo fino, conteúdo rolável e ação principal ao alcance do polegar. */
export function Tela({ titulo, voltar, passo, direita, topo, rodape, atualizar, aba, children }: Props) {
  const cores = useCores();
  const area = useSafeAreaInsets();
  return (
    // O Android já encolhe a janela com o teclado; compensar de novo esconderia o campo.
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cores.fundo }}>
      <View style={{ paddingTop: area.top, paddingHorizontal: margem }}>
        {(voltar || passo || direita || topo) && (
          <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            {voltar && (
              <View style={{ marginLeft: -espaco.m }}>
                <BotaoIcone
                  testID="voltar" icone="arrow-left" nome="Voltar"
                  onPress={() => (typeof voltar === 'function' ? voltar() : router.canGoBack() ? router.back() : router.replace('/'))}
                />
              </View>
            )}
            {topo}
            {passo ? (
              <View style={{ flex: 1 }}><Costura parte={passo.atual / passo.total} rotulo={`Etapa ${passo.atual} de ${passo.total}`} /></View>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            {direita}
          </View>
        )}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={atualizar && <RefreshControl refreshing={atualizar.ocupado} onRefresh={atualizar.onRefresh} tintColor={cores.acao} colors={[cores.acao]} />}
        contentContainerStyle={{ paddingHorizontal: margem, paddingTop: espaco.p, paddingBottom: rodape || aba ? espaco.gg : area.bottom + espaco.gg, gap: espaco.g, flexGrow: 1 }}>
        {titulo && <Texto tipo="titulo">{titulo}</Texto>}
        {children}
      </ScrollView>
      {rodape && (
        <View style={{ paddingHorizontal: margem, paddingTop: espaco.m, paddingBottom: area.bottom + espaco.m, gap: espaco.p, borderTopWidth: 1, borderTopColor: cores.linha, backgroundColor: cores.fundo }}>
          {rodape}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
