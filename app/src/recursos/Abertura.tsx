import { useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Marca, Simbolo, useCores } from '@/ui';

let abriu = false;
/** Falso enquanto a animação de abertura ainda cobre a tela. */
export const jaAbriu = () => abriu;

/** A gota cai, espalha e o palco sobe, revelando o início. Só ao abrir o app; um toque pula. */
export function Abertura({ aoFim }: { aoFim: () => void }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const { height } = useWindowDimensions();
  const queda = useSharedValue(reduzido ? 1 : 0);
  const aperto = useSharedValue(0);
  const onda = useSharedValue(0);
  const nome = useSharedValue(reduzido ? 1 : 0);
  const saida = useSharedValue(0);

  const sair = () => saida.set(withTiming(1, { duration: reduzido ? 200 : 460, easing: Easing.bezier(0.77, 0, 0.175, 1) }, (fim) => { if (fim) scheduleOnRN(aoFim); }));
  useEffect(() => {
    if (!reduzido) {
      queda.set(withTiming(1, { duration: 340, easing: Easing.in(Easing.quad) }));
      aperto.set(withDelay(340, withSequence(withTiming(1, { duration: 80 }), withSpring(0, { duration: 420, dampingRatio: 0.45 }))));
      onda.set(withDelay(340, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) })));
      nome.set(withDelay(520, withTiming(1, { duration: 320, easing: Easing.bezier(0.23, 1, 0.32, 1) })));
    }
    const t = setTimeout(sair, reduzido ? 500 : 1250);
    return () => { clearTimeout(t); abriu = true; };
    // Roda uma vez, na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fundo = useAnimatedStyle(() => (reduzido ? { opacity: 1 - saida.get() } : { transform: [{ translateY: -saida.get() * (height + 60) }] }));
  const gota = useAnimatedStyle(() => ({
    opacity: Math.min(1, queda.get() * 4),
    transform: [{ translateY: -(1 - queda.get()) * height * 0.45 }, { scaleX: 1 + aperto.get() * 0.22 }, { scaleY: 1 - aperto.get() * 0.2 }],
  }));
  const anel = useAnimatedStyle(() => ({ opacity: onda.get() ? (1 - onda.get()) * 0.7 : 0, transform: [{ scale: 0.4 + onda.get() * 2.4 }] }));
  const letras = useAnimatedStyle(() => ({ opacity: nome.get(), transform: [{ translateY: (1 - nome.get()) * 14 }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 10 }, fundo]}>
      <Pressable accessibilityLabel="Eco Jato, abrindo" onPress={sair} style={{ flex: 1, backgroundColor: cores.palco, borderBottomLeftRadius: 44, borderBottomRightRadius: 44, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
        <Animated.View style={[{ position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 3, borderColor: cores.bolha }, anel]} />
        <Animated.View style={gota}><Simbolo altura={96} /></Animated.View>
        <Animated.View style={letras}><Marca tamanho={30} semSimbolo /></Animated.View>
      </Pressable>
    </Animated.View>
  );
}
