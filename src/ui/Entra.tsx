import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

/**
 * Entrada em sequência: cada item chega 45 ms depois do anterior.
 * Usa só opacidade e deslocamento: `entering` tira o bloco do fluxo na versão web e sobrepõe os vizinhos.
 */
export function Entra({ ordem = 0, children, style }: { ordem?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduzido = useReducedMotion();
  const p = useSharedValue(reduzido ? 1 : 0);
  useEffect(() => {
    p.set(reduzido ? 1 : withDelay(ordem * 45, withTiming(1, { duration: 280, easing: Easing.bezier(0.23, 1, 0.32, 1) })));
  }, [reduzido, ordem, p]);
  const estilo = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 16 }] }));
  return <Animated.View style={[style, estilo]}>{children}</Animated.View>;
}
