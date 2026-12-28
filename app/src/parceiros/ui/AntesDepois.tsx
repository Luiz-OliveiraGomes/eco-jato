import { useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { catalogo } from '@/dominio/catalogo';
import type { TipoPeca } from '@/dominio/tipos';
import { DesenhoPeca, Icone, Texto, raio, sombra, useCorDaPeca, useCores } from '@/ui';

/** Desenho de antes e depois. Arrastar a costura revela a peça limpa. */
export function AntesDepois({ tipo, titulo, largura }: { tipo: TipoPeca; titulo: string; largura: number }) {
  const cores = useCores();
  const cor = useCorDaPeca()(tipo);
  const altura = largura * 0.66;
  const x = useSharedValue(0.68);
  const inicio = useSharedValue(0.5);
  const [valor, setValor] = useState(50);
  const opcoes = Object.fromEntries(catalogo[tipo].grupos.map((g) => [g.chave, g.opcoes[0].valor]));
  const arrastar = usePanGesture({
    activeOffsetX: [-6, 6], failOffsetY: [-12, 12],
    onActivate: () => inicio.set(x.get()),
    onUpdate: (e) => x.set(Math.min(0.96, Math.max(0.04, inicio.get() + e.translationX / largura))),
  });
  const recorte = useAnimatedStyle(() => ({ width: x.get() * largura }));
  const linha = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() * largura - 22 }] }));
  const ir = (v: number) => { setValor(v); x.set(withSpring(v / 100, { duration: 300, dampingRatio: 1 })); };
  const peca = (suja: boolean) => (
    <View style={{ width: largura, height: altura, backgroundColor: suja ? cores.etiqueta : cor.fundo, alignItems: 'center', justifyContent: 'center' }}>
      <DesenhoPeca peca={{ tipo, opcoes, sinais: suja ? ['mancha'] : [] }} largura={largura * 0.62} />
    </View>
  );
  return (
    <GestureHandlerRootView style={{ width: largura }}>
      <GestureDetector gesture={arrastar}>
        <View
          accessible accessibilityRole="adjustable" accessibilityLabel={`${titulo}, desenho de antes e depois`} accessibilityValue={{ min: 0, max: 100, now: valor }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => ir(e.nativeEvent.actionName === 'increment' ? 90 : 10)}
          style={{ width: largura, height: altura, borderRadius: raio.cartao, overflow: 'hidden' }}>
          {peca(false)}
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, height: altura, overflow: 'hidden' }, recorte]}>{peca(true)}</Animated.View>
          <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 44, alignItems: 'center', justifyContent: 'center' }, linha]}>
            <View style={{ position: 'absolute', top: 0, bottom: 0, width: 0, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: cores.acao }} />
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: cores.superficie, alignItems: 'center', justifyContent: 'center', boxShadow: sombra }}><Icone nome="arrow-left-right" cor="acao" tamanho={18} /></View>
          </Animated.View>
        </View>
      </GestureDetector>
      <Texto tipo="apoioForte" style={{ paddingTop: 6 }}>{titulo}</Texto>
    </GestureHandlerRootView>
  );
}
