import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import { DesenhoPeca } from '@/ui';

const traco = { stroke: '#09292B', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** Sala da capa: um brilho passa pelo sofá, como limpeza recém-feita. */
export function Cena({ largura }: { largura: number }) {
  const reduzido = useReducedMotion();
  const altura = largura * 0.42;
  const sofa = largura * 0.62;
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduzido) p.set(withDelay(900, withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.cubic) }), withDelay(2600, withTiming(0, { duration: 0 }))), 3)));
  }, [reduzido, p]);
  const brilho = (atraso: number) => {
    'worklet';
    const v = reduzido ? 0.5 : Math.min(1, Math.max(0, p.get() * 1.6 - atraso));
    return { opacity: Math.sin(v * Math.PI), transform: [{ scale: 0.6 + Math.sin(v * Math.PI) * 0.4 }, { rotate: `${v * 40}deg` }] };
  };
  const b1 = useAnimatedStyle(() => brilho(0));
  const b2 = useAnimatedStyle(() => brilho(0.3));
  const b3 = useAnimatedStyle(() => brilho(0.6));
  const estrela = (tamanho: number) => (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24"><Path d="M12 1q1.4 9.6 11 11-9.600 1.400-11 11-1.400-9.600-11-11 9.600-1.400 11-11z" fill="#FFFFFF" /></Svg>
  );
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden style={{ height: altura, width: largura, alignSelf: 'center' }}>
      <Svg width={largura} height={altura} viewBox="0 0 320 134" style={{ position: 'absolute' }}>
        <Circle cx={160} cy={76} r={74} fill="#0A6B6E" />
        <Ellipse cx={160} cy={121} rx={146} ry={12} fill="#F8CC63" />
        <Ellipse cx={160} cy={120} rx={118} ry={7} fill="none" stroke="#DE9F33" strokeWidth={2} strokeDasharray="6 6" />
        <Line x1={40} x2={40} y1={46} y2={114} {...traco} />
        <Path d="M28 116H52" {...traco} strokeWidth={5} />
        <Path d="M28 18H52L62 46H18Z" fill="#FFA685" {...traco} />
        <Path d="M284 92C280 70 284 56 296 44C300 62 296 78 288 92" fill="#B0D696" {...traco} />
        <Path d="M282 92C276 78 268 70 256 68C260 82 270 90 280 94" fill="#7DB060" {...traco} />
        <Path d="M286 92C292 80 300 74 310 74C308 86 300 92 290 95" fill="#7DB060" {...traco} />
        <Path d="M270 92H300L296 116H274Z" fill="#FFFFFF" {...traco} />
        <Rect x={271} y={91} width={28} height={7} rx={3} fill="#D8E4E2" {...traco} />
      </Svg>
      <View style={{ position: 'absolute', left: (largura - sofa) / 2, bottom: altura * 0.055 }}><DesenhoPeca peca={{ tipo: 'sofa', opcoes: {} }} largura={sofa} /></View>
      <Animated.View style={[{ position: 'absolute', left: largura * 0.3, top: altura * 0.26 }, b1]}>{estrela(22)}</Animated.View>
      <Animated.View style={[{ position: 'absolute', left: largura * 0.48, top: altura * 0.12 }, b2]}>{estrela(30)}</Animated.View>
      <Animated.View style={[{ position: 'absolute', left: largura * 0.65, top: altura * 0.36 }, b3]}>{estrela(20)}</Animated.View>
    </View>
  );
}
