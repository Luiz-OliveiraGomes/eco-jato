import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useCores } from './tema';

const lugares = [
  { x: 6, d: 14, t: 5200, e: 0 }, { x: 18, d: 26, t: 6400, e: 1500 }, { x: 34, d: 10, t: 4600, e: 700 }, { x: 52, d: 18, t: 5800, e: 2300 },
  { x: 73, d: 34, t: 7000, e: 300 }, { x: 80, d: 12, t: 4900, e: 0 }, { x: 91, d: 22, t: 6100, e: 1000 },
];

function Bolha({ x, d, t, e, i, altura, vezes }: (typeof lugares)[number] & { i: number; altura: number; vezes: number }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduzido) p.set(withDelay(e, withRepeat(withTiming(1, { duration: t, easing: Easing.linear }), vezes)));
  }, [reduzido, p, e, t, vezes]);
  const parada = 0.25 + ((i * 37) % 50) / 100;
  const estilo = useAnimatedStyle(() => {
    const v = reduzido ? parada : p.get();
    return {
      opacity: interpolate(v, [0, 0.15, 0.7, 1], [0, 0.5, 0.35, 0]),
      transform: [{ translateY: -v * altura }, { translateX: Math.sin(v * 7 + i) * 6 }],
    };
  });
  return <Animated.View style={[estilos.bolha, { left: `${x}%`, width: d, height: d, borderRadius: d / 2, borderColor: cores.bolha }, estilo]} />;
}

/** Espuma subindo no palco. Roda poucas vezes e descansa; com movimento reduzido fica parada. */
export function Bolhas({ altura = 220, vezes = 3, todas }: { altura?: number; vezes?: number; todas?: boolean }) {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {/* Só do lado direito quando há título: bolha não passa por trás de texto. */}
      {lugares.filter((l) => todas || l.x > 60).map((l, i) => <Bolha key={l.x} {...l} i={i} altura={altura} vezes={vezes} />)}
    </View>
  );
}
const estilos = StyleSheet.create({ bolha: { position: 'absolute', bottom: -10, borderWidth: 2 } });
