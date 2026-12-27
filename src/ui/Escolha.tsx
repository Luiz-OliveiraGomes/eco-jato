import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icone } from './Icone';
import { Pressionavel } from './Pressionavel';
import { Texto } from './Texto';
import { espaco, toque, useCores } from './tema';

type Item<T extends string> = { valor: T; nome: string };

/** Cor que preenche a opção marcada, com uma mola curta. */
export function Preenche({ marcado, raio: r }: { marcado: boolean; raio: number }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const p = useSharedValue(marcado ? 1 : 0);
  useEffect(() => {
    p.set(reduzido || !marcado ? withTiming(marcado ? 1 : 0, { duration: 140 }) : withSpring(1, { duration: 320, dampingRatio: 0.72 }));
  }, [marcado, reduzido, p]);
  const estilo = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get() * 1.6), transform: [{ scale: reduzido ? 1 : 0.82 + p.get() * 0.18 }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { margin: -1.5, borderRadius: r, backgroundColor: cores.acao }, estilo]} />;
}

/** Opções lado a lado. `varios` permite marcar mais de uma. */
export function Escolha<T extends string>({ titulo, itens, marcados, aoMudar, varios, erro }: {
  titulo?: string; itens: Item<T>[]; marcados: T[]; aoMudar: (v: T) => void; varios?: boolean; erro?: string;
}) {
  const cores = useCores();
  return (
    <View style={{ gap: espaco.p }} accessibilityRole={varios ? undefined : 'radiogroup'} accessibilityLabel={titulo}>
      {titulo && (
        <View style={{ flexDirection: 'row', gap: espaco.p, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <Texto tipo="forte">{titulo}</Texto>
          {erro && <Texto tipo="apoioForte" cor="erro" accessibilityLiveRegion="polite">{erro}</Texto>}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
        {itens.map((i) => {
          const marcado = marcados.includes(i.valor);
          return (
            <Pressionavel
              key={i.valor}
              vibrar
              onPress={() => aoMudar(i.valor)}
              accessibilityRole={varios ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: marcado }}
              accessibilityLabel={titulo ? `${titulo}: ${i.nome}` : i.nome}
              style={{
                minHeight: toque, minWidth: 60, paddingHorizontal: espaco.g + 2, borderRadius: toque / 2, borderWidth: 1.5,
                borderColor: marcado ? 'transparent' : erro ? cores.erro : cores.borda,
                backgroundColor: cores.superficie,
                flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}>
              <Preenche marcado={marcado} raio={toque / 2} />
              {varios && <Icone nome={marcado ? 'check' : 'plus'} cor={marcado ? 'sobreAcao' : 'suave'} tamanho={20} />}
              <Texto tipo={marcado ? 'forte' : 'corpo'} cor={marcado ? 'sobreAcao' : 'texto'}>{i.nome}</Texto>
            </Pressionavel>
          );
        })}
      </View>
    </View>
  );
}

export function Contador({ valor, aoMudar, nome, aoRemover }: {
  valor: number; aoMudar: (n: number) => void; nome: string; aoRemover?: () => void;
}) {
  const cores = useCores();
  const tirar = valor === 1 && aoRemover;
  const lado = (icone: 'minus' | 'plus' | 'trash-can-outline', rotulo: string, acao: () => void, desligado = false) => (
    <Pressionavel
      vibrar accessibilityLabel={rotulo} disabled={desligado} accessibilityState={{ disabled: desligado }} onPress={acao}
      style={{ width: toque, height: toque, alignItems: 'center', justifyContent: 'center' }}>
      <View style={desligado && { opacity: 0.35 }}><Icone nome={icone} cor={icone === 'trash-can-outline' ? 'erro' : 'acao'} /></View>
    </Pressionavel>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: 28, backgroundColor: cores.escolha, padding: 3 }}>
      {tirar
        ? lado('trash-can-outline', `Tirar ${nome}`, aoRemover)
        : lado('minus', `Diminuir ${nome}`, () => aoMudar(valor - 1), valor <= 1)}
      <Texto tipo="forte" accessibilityLabel={`${valor} ${nome}`} accessibilityLiveRegion="polite" style={{ minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{valor}</Texto>
      {lado('plus', `Aumentar ${nome}`, () => aoMudar(valor + 1), valor >= 20)}
    </View>
  );
}
