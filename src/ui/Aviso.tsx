import { useEffect } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Botao } from './Botao';
import { Icone, type NomeIcone } from './Icone';
import { Texto } from './Texto';
import { espaco, raio, useCores, type Cores } from './tema';

type Tom = 'erro' | 'atencao' | 'certo' | 'info';
const tons: Record<Tom, { fundo: keyof Cores; cor: keyof Cores; icone: NomeIcone }> = {
  erro: { fundo: 'fundoErro', cor: 'erro', icone: 'alert-circle-outline' },
  atencao: { fundo: 'fundoAtencao', cor: 'atencao', icone: 'alert-outline' },
  certo: { fundo: 'fundoCerto', cor: 'certo', icone: 'check-circle-outline' },
  info: { fundo: 'escolha', cor: 'texto', icone: 'information-outline' },
};

export function Aviso({ tom = 'info', texto, icone, acao }: {
  tom?: Tom; texto: string; icone?: NomeIcone; acao?: { titulo: string; onPress: () => void };
}) {
  const cores = useCores();
  const t = tons[tom];
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: cores[t.fundo], borderRadius: raio.campo, padding: espaco.m, gap: espaco.mini }}>
      <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center' }}>
        <Icone nome={icone ?? t.icone} cor={t.cor} />
        <Texto cor={t.cor} style={{ flex: 1 }}>{texto}</Texto>
      </View>
      {acao && <Botao tipo="contorno" titulo={acao.titulo} onPress={acao.onPress} />}
    </View>
  );
}

export function Vazio({ titulo, apoio, acao, children }: {
  titulo: string; apoio?: string; acao?: { titulo: string; onPress: () => void }; children?: React.ReactNode;
}) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: espaco.xxg, gap: espaco.p }}>
      {children}
      <Texto tipo="secao" style={{ textAlign: 'center' }}>{titulo}</Texto>
      {apoio && <Texto cor="suave" style={{ textAlign: 'center' }}>{apoio}</Texto>}
      {acao && <View style={{ marginTop: espaco.p, minWidth: 200 }}><Botao titulo={acao.titulo} onPress={acao.onPress} /></View>}
    </View>
  );
}

export function Esqueleto({ altura, largura = '100%' }: { altura: number; largura?: DimensionValue }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const brilho = useSharedValue(1);
  useEffect(() => {
    if (!reduzido) brilho.set(withRepeat(withTiming(0.45, { duration: 700 }), -1, true));
  }, [reduzido, brilho]);
  const estilo = useAnimatedStyle(() => ({ opacity: brilho.get() }));
  return <Animated.View accessible accessibilityLabel="Carregando" style={[{ height: altura, width: largura, borderRadius: raio.cartao, backgroundColor: cores.linha }, estilo]} />;
}
