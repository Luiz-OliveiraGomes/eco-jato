import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bolhas } from './Bolhas';
import { BotaoIcone } from './Botao';
import { Costura } from './Costura';
import { Texto } from './Texto';
import { alturaBarra, espaco, margem, raio, sombra, useCores } from './tema';

type Props = {
  titulo?: string;
  apoio?: string;
  voltar?: boolean | (() => void);
  passo?: { atual: number; total: number };
  direita?: ReactNode;
  topo?: ReactNode;
  /** Conteúdo sobre a cor cheia, acima da folha. */
  palco?: ReactNode;
  rodape?: ReactNode;
  atualizar?: { ocupado: boolean; onRefresh: () => void };
  aba?: boolean;
  children: ReactNode;
};

/** Moldura de todas as telas: palco em petróleo, folha clara por cima e ação ao alcance do polegar. */
export function Tela({ titulo, apoio, voltar, passo, direita, topo, palco, rodape, atualizar, aba, children }: Props) {
  const cores = useCores();
  const area = useSafeAreaInsets();
  return (
    // O Android já encolhe a janela com o teclado; compensar de novo esconderia o campo.
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: cores.palco }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%', backgroundColor: cores.fundo }} />
      <View style={{ paddingTop: area.top, paddingHorizontal: margem, backgroundColor: cores.palco }}>
        {(voltar || passo || direita || topo) && (
          <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            {voltar && (
              <View style={{ marginLeft: -espaco.m }}>
                <BotaoIcone
                  testID="voltar" icone="arrow-left" nome="Voltar" cor="sobrePalco"
                  onPress={() => (typeof voltar === 'function' ? voltar() : router.canGoBack() ? router.back() : router.replace('/'))}
                />
              </View>
            )}
            {topo}
            {passo ? (
              <View style={{ flex: 1 }}><Costura noPalco parte={passo.atual / passo.total} rotulo={`Etapa ${passo.atual} de ${passo.total}`} /></View>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            {direita}
          </View>
        )}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={atualizar && <RefreshControl refreshing={atualizar.ocupado} onRefresh={atualizar.onRefresh} tintColor={cores.sobrePalco} colors={[cores.acao]} />}
        contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: cores.palco, paddingHorizontal: margem, paddingTop: espaco.mini, paddingBottom: raio.folha + espaco.g, gap: espaco.mini }}>
          <Bolhas />
          {titulo && <Texto tipo="titulo" cor="sobrePalco">{titulo}</Texto>}
          {apoio && <Texto cor="palcoSuave">{apoio}</Texto>}
          {palco}
        </View>
        <View
          style={{
            flexGrow: 1, marginTop: -raio.folha, borderTopLeftRadius: raio.folha, borderTopRightRadius: raio.folha, backgroundColor: cores.fundo,
            paddingHorizontal: margem, paddingTop: espaco.gg, gap: espaco.g,
            paddingBottom: aba ? alturaBarra + area.bottom + espaco.xxg : rodape ? espaco.gg : area.bottom + espaco.gg,
          }}>
          {children}
        </View>
      </ScrollView>
      {rodape && (
        <View style={{ paddingHorizontal: margem, paddingTop: espaco.m, paddingBottom: area.bottom + espaco.m, gap: espaco.p, backgroundColor: cores.superficie, borderTopLeftRadius: raio.cartao, borderTopRightRadius: raio.cartao, boxShadow: sombra }}>
          {rodape}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
