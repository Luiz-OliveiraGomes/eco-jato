import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, useNativeGesture, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { espaco, raio, useCores } from '@/ui';

export type Nivel = 'mapa' | 'lista';

/** Painel com duas paradas. A tela precisa de um GestureHandlerRootView em volta.  O dedo leva 1:1; ao soltar, a mola termina na parada mais próxima do impulso. */
export function Painel({ nivel, aoMudar, baixo, alto, cabecalho, noMapa, naLista, rodape }: {
  nivel: Nivel; aoMudar: (n: Nivel) => void; baixo: number; alto: number;
  cabecalho: ReactNode; noMapa: ReactNode; naLista: ReactNode; rodape: number;
}) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const curso = alto - baixo;
  const y = useSharedValue(nivel === 'lista' ? 0 : curso);
  const inicio = useSharedValue(0);
  const rolagem = useSharedValue(0);
  const puxando = useSharedValue(false);

  useEffect(() => {
    const alvo = nivel === 'lista' ? 0 : curso;
    y.set(reduzido ? alvo : withSpring(alvo, { duration: 420, dampingRatio: 0.92 }));
  }, [nivel, curso, reduzido, y]);

  const levar = (t: number) => {
    'worklet';
    const v = inicio.get() + t;
    y.set(v < 0 ? v * 0.2 : v > curso ? curso + (v - curso) * 0.2 : v);
  };
  const soltar = (velocidade: number) => {
    'worklet';
    const lista = y.get() + velocidade * 0.18 < curso / 2;
    const alvo = lista ? 0 : curso;
    y.set(reduzido ? alvo : withSpring(alvo, { duration: 420, dampingRatio: 0.86, velocity: velocidade }));
    scheduleOnRN(aoMudar, lista ? 'lista' : 'mapa');
  };
  const ajuste = {
    activeOffsetY: [-8, 8] as [number, number], failOffsetX: [-16, 16] as [number, number],
    onActivate: () => { 'worklet'; inicio.set(y.get()); },
    onUpdate: (e: { translationY: number }) => { 'worklet'; levar(e.translationY); },
    onDeactivate: (e: { velocityY: number }) => { 'worklet'; soltar(e.velocityY); },
  };
  const peloTopo = usePanGesture(ajuste);
  const pelosCartoes = usePanGesture(ajuste);
  const rolar = useNativeGesture({});
  // Com a lista no topo, continuar puxando para baixo devolve o mapa.
  const puxar = usePanGesture({
    activeOffsetY: 10, failOffsetX: [-16, 16], simultaneousWith: rolar,
    onActivate: () => { puxando.set(rolagem.get() <= 0); inicio.set(y.get()); },
    onUpdate: (e) => { if (puxando.get()) levar(Math.max(0, e.translationY)); },
    onDeactivate: (e) => { if (puxando.get()) soltar(e.velocityY); },
  });

  const caixa = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const some = useAnimatedStyle(() => ({ opacity: Math.max(0, (y.get() / curso) * 2 - 1) }));
  const surge = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - (y.get() / curso) * 2) }));
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: alto, backgroundColor: cores.fundo, borderTopLeftRadius: raio.folha, borderTopRightRadius: raio.folha, boxShadow: '0px -6px 24px rgba(9, 41, 43, 0.14)' }, caixa]}>
        <GestureDetector gesture={peloTopo}>
          <View>
            <View style={{ alignItems: 'center', paddingTop: espaco.p, paddingBottom: espaco.mini }}>
              <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: cores.borda, opacity: 0.6 }} />
            </View>
            {cabecalho}
          </View>
        </GestureDetector>
        <View style={{ flex: 1 }}>
        <Animated.View
          pointerEvents={nivel === 'lista' ? 'auto' : 'none'} accessibilityElementsHidden={nivel !== 'lista'} importantForAccessibility={nivel === 'lista' ? 'auto' : 'no-hide-descendants'}
          style={[{ flex: 1 }, surge]}>
          <GestureDetector gesture={puxar}>
            <View style={{ flex: 1 }}>
              <GestureDetector gesture={rolar}>
                <ScrollView
                  bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={(e) => rolagem.set(e.nativeEvent.contentOffset.y)}
                  contentContainerStyle={{ paddingBottom: rodape }}>
                  {naLista}
                </ScrollView>
              </GestureDetector>
            </View>
          </GestureDetector>
        </Animated.View>
        <Animated.View
          pointerEvents={nivel === 'mapa' ? 'auto' : 'none'} accessibilityElementsHidden={nivel !== 'mapa'} importantForAccessibility={nivel === 'mapa' ? 'auto' : 'no-hide-descendants'}
          style={[{ position: 'absolute', left: 0, right: 0, top: 0 }, some]}>
          <GestureDetector gesture={pelosCartoes}><View>{noMapa}</View></GestureDetector>
        </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}
