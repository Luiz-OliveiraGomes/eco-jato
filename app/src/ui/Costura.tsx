import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { useCores } from './tema';

function Pontos({ largura, cor }: { largura: number; cor: string }) {
  return (
    <Svg width={largura} height={4}>
      <Line x1={3} x2={largura - 2} y1={2} y2={2} stroke={cor} strokeWidth={3} strokeLinecap="round" strokeDasharray="8 7" />
    </Svg>
  );
}

/** Linha de costura: a marca do andamento em todo o app. `parte` vai de 0 a 1. */
export function Costura({ parte, rotulo, nos = 0, noPalco }: { parte: number; rotulo: string; nos?: number; noPalco?: boolean }) {
  const cores = useCores();
  const linha = noPalco ? cores.bolha : cores.costura;
  const reduzido = useReducedMotion();
  const [largura, setLargura] = useState(0);
  const avanco = useSharedValue(0);
  useEffect(() => {
    avanco.set(reduzido ? parte : withTiming(parte, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [parte, reduzido, avanco]);
  const janela = useAnimatedStyle(() => ({ transform: [{ translateX: -largura * (1 - avanco.get()) }] }));
  const conteudo = useAnimatedStyle(() => ({ transform: [{ translateX: largura * (1 - avanco.get()) }] }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={rotulo}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(parte * 100) }}
      onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
      style={estilos.faixa}>
      {largura > 0 && (
        <>
          <Pontos largura={largura} cor={noPalco ? 'rgba(255,255,255,0.28)' : cores.linha} />
          <Animated.View style={[StyleSheet.absoluteFill, estilos.meio, { overflow: 'hidden' }, janela]}>
            <Animated.View style={conteudo}><Pontos largura={largura} cor={linha} /></Animated.View>
          </Animated.View>
          {Array.from({ length: nos }, (_, i) => {
            const passou = i / (nos - 1) <= parte + 0.001;
            return (
              <View
                key={i}
                style={[
                  estilos.no,
                  { left: (largura - 14) * (i / (nos - 1)), backgroundColor: passou ? linha : noPalco ? cores.palco : cores.superficie, borderColor: passou ? linha : noPalco ? cores.palcoSuave : cores.borda },
                ]}
              />
            );
          })}
        </>
      )}
    </View>
  );
}
const estilos = StyleSheet.create({
  faixa: { height: 16, justifyContent: 'center', overflow: 'hidden' },
  meio: { justifyContent: 'center' },
  no: { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
});
