import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icone, Pressionavel, alturaBarra, espaco, fontes, useCores, type NomeIcone } from '@/ui';

export type Aba = { nome: string; titulo: string; icone: NomeIcone; ativo: NomeIcone; aviso?: number };
export const abas: Aba[] = [
  { nome: 'index', titulo: 'Início', icone: 'home-outline', ativo: 'home' },
  { nome: 'casa', titulo: 'Minha Casa', icone: 'sofa-outline', ativo: 'sofa' },
  { nome: 'pedidos', titulo: 'Pedidos', icone: 'clipboard-text-outline', ativo: 'clipboard-text' },
  { nome: 'conta', titulo: 'Conta', icone: 'account-outline', ativo: 'account' },
];

/** Barra solta sobre o conteúdo. A marca desliza até a aba tocada. */
export function BarraAbas({ state, emitter, navigateToTab, itens = abas }: BottomTabBarProps & { itens?: Aba[] }) {
  const cores = useCores();
  const area = useSafeAreaInsets();
  const reduzido = useReducedMotion();
  const [largura, setLargura] = useState(0);
  const posicao = useSharedValue(state.index);
  useEffect(() => {
    posicao.set(reduzido ? state.index : withSpring(state.index, { duration: 380, dampingRatio: 0.8 }));
  }, [state.index, reduzido, posicao]);
  const passo = largura / itens.length;
  const marca = useAnimatedStyle(() => ({ transform: [{ translateX: posicao.get() * passo }] }));
  return (
    <View
      pointerEvents="box-none"
      // Esfumado: o conteúdo some atrás da barra em vez de aparecer cortado embaixo dela.
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: espaco.xxg, paddingBottom: area.bottom + espaco.m, paddingHorizontal: espaco.g, alignItems: 'center', experimental_backgroundImage: `linear-gradient(to bottom, ${cores.fundo}00, ${cores.fundo} 62%)` }}>
      <View
        accessibilityRole="tablist"
        style={{ width: '100%', maxWidth: 440, height: alturaBarra, borderRadius: alturaBarra / 2, backgroundColor: cores.superficie, boxShadow: '0px 8px 28px rgba(9, 41, 43, 0.2)', padding: 5 }}>
        <View style={{ flex: 1, flexDirection: 'row' }} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
          {largura > 0 && <Animated.View style={[{ position: 'absolute', width: passo, top: 0, bottom: 0, borderRadius: alturaBarra / 2, backgroundColor: cores.palco }, marca]} />}
          {state.routes.map((rota, i) => {
            const aba = itens.find((a) => a.nome === rota.name);
            if (!aba) return null;
            const ativa = state.index === i;
            return (
              <Pressionavel
                key={rota.key}
                vibrar
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
                accessibilityLabel={aba.aviso ? `${aba.titulo}, ${aba.aviso} para ver` : aba.titulo}
                onPress={() => {
                  const evento = emitter.emit({ type: 'tabPress', target: rota.key, canPreventDefault: true });
                  if (!ativa && !evento.defaultPrevented) navigateToTab(rota.key);
                }}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                <Icone nome={ativa ? aba.ativo : aba.icone} cor={ativa ? 'sobrePalco' : 'suave'} tamanho={23} />
                {!!aba.aviso && (
                  <View style={{ position: 'absolute', top: 5, left: '58%', minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: cores.erro, alignItems: 'center', justifyContent: 'center' }}>
                    <Text maxFontSizeMultiplier={1} style={{ fontFamily: fontes.corpoMedio, fontSize: 11, lineHeight: 14, color: cores.superficie }}>{aba.aviso}</Text>
                  </View>
                )}
                <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontFamily: fontes.corpoMedio, fontSize: 11.5, color: ativa ? cores.sobrePalco : cores.suave }}>{aba.titulo}</Text>
              </Pressionavel>
            );
          })}
        </View>
      </View>
    </View>
  );
}
