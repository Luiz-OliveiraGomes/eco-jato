import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { Icone, type NomeIcone } from './Icone';
import { Pressionavel } from './Pressionavel';
import { Texto } from './Texto';
import { espaco, toque, useCores, type Cores } from './tema';

type Props = {
  titulo: string;
  onPress: () => void;
  tipo?: 'principal' | 'contorno' | 'texto' | 'perigo' | 'preto' | 'vazado';
  icone?: NomeIcone;
  ocupado?: boolean;
  /** Deu certo: o carregando vira visto antes de sair da tela. */
  feito?: boolean;
  desligado?: boolean;
  /** O que falta. Tocar no botão cinza explica em vez de não fazer nada. */
  porque?: string;
  grande?: boolean;
  testID?: string;
};
export function Botao({ titulo, onPress, tipo = 'principal', icone, ocupado, feito, desligado, porque, grande, testID }: Props) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const [explica, setExplica] = useState(false);
  const lado = useSharedValue(0);
  const treme = useAnimatedStyle(() => ({ transform: [{ translateX: lado.get() }] }));
  const apagado = desligado && !ocupado && !feito;
  const mostra = explica && apagado && !!porque;
  const corTexto: keyof Cores = apagado ? 'suave' : tipo === 'principal' ? 'sobreAcao' : tipo === 'preto' ? 'sobreTinta' : tipo === 'vazado' ? 'tinta' : tipo === 'perigo' ? 'erro' : 'acao';
  const tocar = () => {
    if (!apagado) return onPress();
    setExplica(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    if (!reduzido) lado.set(withSequence(...[-7, 6, -4, 3, 0].map((x) => withTiming(x, { duration: 55 }))));
  };
  return (
    <Animated.View style={[{ gap: espaco.mini }, treme]}>
      {mostra && <Texto tipo="apoioForte" cor="erro" accessibilityLiveRegion="assertive" style={{ textAlign: 'center' }}>{porque}</Texto>}
      <Pressionavel
        testID={testID}
        onPress={tocar}
        disabled={ocupado || feito || (desligado && !porque)}
        accessibilityState={{ disabled: !!(ocupado || feito || desligado), busy: !!ocupado }}
        accessibilityLabel={feito ? `${titulo}, pronto` : ocupado ? `${titulo}, aguarde` : titulo}
        accessibilityHint={apagado ? porque : undefined}
        style={[
          estilos.base,
          { minHeight: tipo === 'principal' || tipo === 'preto' || tipo === 'vazado' ? (grande ? 64 : 56) : toque },
          tipo === 'principal' && { backgroundColor: apagado ? cores.linha : cores.acao },
          tipo === 'preto' && { backgroundColor: apagado ? cores.linha : cores.tinta },
          tipo === 'vazado' && { borderWidth: 1.5, borderColor: cores.tinta },
          tipo === 'contorno' && { borderWidth: 1.5, borderColor: cores.acao },
        ]}>
        <View style={estilos.dentro}>
          {feito ? (
            <Animated.View entering={reduzido ? undefined : ZoomIn.duration(200).withInitialValues({ transform: [{ scale: 0.6 }] })}><Icone nome="check-bold" cor={corTexto} tamanho={26} /></Animated.View>
          ) : ocupado ? (
            <ActivityIndicator color={cores[corTexto]} />
          ) : (
            icone && <Icone nome={icone} cor={corTexto} tamanho={22} />
          )}
          {!feito && <Texto tipo="forte" cor={corTexto} style={{ textAlign: 'center', flexShrink: 1 }}>{titulo}</Texto>}
        </View>
      </Pressionavel>
    </Animated.View>
  );
}
const estilos = StyleSheet.create({
  base: { borderRadius: 32, justifyContent: 'center', paddingHorizontal: espaco.g, paddingVertical: espaco.p },
  dentro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espaco.p },
});

export function BotaoIcone({ icone, nome, onPress, cor = 'texto', desligado, testID }: {
  icone: NomeIcone; nome: string; onPress: () => void; cor?: keyof Cores; desligado?: boolean; testID?: string;
}) {
  return (
    <Pressionavel
      testID={testID}
      accessibilityLabel={nome}
      accessibilityState={{ disabled: !!desligado }}
      disabled={desligado}
      onPress={onPress}
      style={{ width: toque, height: toque, alignItems: 'center', justifyContent: 'center' }}>
      <View style={desligado && { opacity: 0.35 }}><Icone nome={icone} cor={cor} /></View>
    </Pressionavel>
  );
}
