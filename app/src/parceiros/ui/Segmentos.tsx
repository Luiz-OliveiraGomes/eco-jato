import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Pressionavel, Texto, raio, useCores } from '@/ui';

/** Partes de uma mesma tela, sempre em uma linha. O fundo desliza até a parte aberta. */
export function Segmentos<T extends string>({ itens, valor, aoMudar }: { itens: { valor: T; nome: string; conta?: number }[]; valor: T; aoMudar: (v: T) => void }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const [largura, setLargura] = useState(0);
  const i = Math.max(0, itens.findIndex((x) => x.valor === valor));
  const lado = largura / itens.length;
  const p = useSharedValue(i);
  useEffect(() => { p.set(reduzido ? withTiming(i, { duration: 120 }) : withSpring(i, { duration: 320, dampingRatio: 0.85 })); }, [i, p, reduzido]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: p.get() * lado }] }));
  return (
    <View accessibilityRole="tablist" style={{ backgroundColor: cores.escolha, borderRadius: raio.campo + 4, padding: 4 }}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
        {lado > 0 && <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, width: lado, borderRadius: raio.campo, backgroundColor: cores.superficie }, estilo]} />}
        {itens.map((x) => (
          <Pressionavel key={x.valor} testID={`parte-${x.valor}`} vibrar onPress={() => aoMudar(x.valor)} accessibilityRole="tab" accessibilityState={{ selected: x.valor === valor }} accessibilityLabel={x.conta === undefined ? x.nome : `${x.nome}, ${x.conta}`} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 }}>
            <Texto tipo="apoioForte" cor={x.valor === valor ? 'acao' : 'suave'} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>{x.conta ? `${x.nome} ${x.conta}` : x.nome}</Texto>
          </Pressionavel>
        ))}
      </View>
    </View>
  );
}
