import { memo, useEffect, useState } from 'react';
import { PixelRatio, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDecay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { BotaoIcone, Icone, Pressionavel, Texto, fontes, sombra, useCores, type NomeIcone } from '@/ui';
import { bairros, mundo } from '../dados/bairros';
import { desenho } from '../dados/mapa-natal';
import { agrupar } from '../dominio/grupos';
import { Monograma, corDoParceiro } from './Monograma';

export type Marcador = { id: string; x: number; y: number; nome: string; cor: number; rotulo: string };
export type Area = { id: string; x: number; y: number; km: number; cor?: number };
export type Foco = { chave: string; x: number; y: number; km?: number };
export type PontoDoMapa = { id: string; x: number; y: number; icone: NomeIcone; nome: string; urgente?: boolean };

const claro = { agua: '#A9DCE0', terra: '#F0F3EC', verde: '#CFE5C4', areia: '#F5E3B5', limites: '#C6D4D0', leve: '#FFFFFF', via: '#FFFFFF', rodovia: '#F8CC63', nome: '#4A6163' };
const escuro = { agua: '#0A3440', terra: '#173C3E', verde: '#1D4B3B', areia: '#48472F', limites: '#2C5153', leve: '#214A4C', via: '#2D5B5D', rodovia: '#8A7330', nome: '#B4D6D4' };

/** Só os nomes que cabem sem encostar um no outro. */
const nomes = bairros.reduce<typeof bairros>((feitos, b) => (feitos.some((x) => Math.hypot((x.x - b.x) * 0.55, x.y - b.y) < 46) ? feitos : [...feitos, b]), []);

const Desenho = memo(function Desenho({ largura, comNomes }: { largura: number; comNomes: boolean }) {
  const c = useColorScheme() === 'dark' ? escuro : claro;
  return (
    <Svg width={largura} height={(largura * mundo.altura) / mundo.largura} viewBox={`0 0 ${mundo.largura} ${mundo.altura}`}>
      <Path d={desenho.terra} fill={c.terra} />
      <Path d={desenho.verde} fill={c.verde} />
      <Path d={desenho.areia} fill={c.areia} />
      <Path d={desenho.agua} fill={c.agua} fillRule="evenodd" />
      <Path d={desenho.viasLeves} stroke={c.leve} strokeWidth={1.4} fill="none" />
      <Path d={desenho.limites} stroke={c.limites} strokeWidth={1} strokeDasharray="4 4" fill="none" />
      <Path d={desenho.vias} stroke={c.via} strokeWidth={2.6} strokeLinejoin="round" fill="none" />
      <Path d={desenho.rodovias} stroke={c.rodovia} strokeWidth={3.6} strokeLinejoin="round" fill="none" />
      {comNomes && nomes.map((b) => (
        <SvgText key={`${b.nome}${b.x}`} x={b.x} y={b.y + 4} fontSize={13} fontFamily={fontes.corpoMedio} fill={c.nome} textAnchor="middle">{b.nome}</SvgText>
      ))}
    </Svg>
  );
});

type Camera = { tx: SharedValue<number>; ty: SharedValue<number>; s: SharedValue<number>; u: number };

/** Preso a um ponto do mapa, mas sem crescer junto com ele. */
function Preso({ camera, x, y, acima, children }: { camera: Camera; x: number; y: number; acima: number; children: React.ReactNode }) {
  const { tx, ty, s, u } = camera;
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() + x * u * s.get() - 80 }, { translateY: ty.get() + y * u * s.get() - 100 }] }));
  return <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, top: 0, width: 160, height: 100, alignItems: 'center', justifyContent: 'flex-end', zIndex: acima }, estilo]}>{children}</Animated.View>;
}

function Alfinete({ m, ativo, aoTocar }: { m: Marcador; ativo: boolean; aoTocar: () => void }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const p = useSharedValue(0);
  const nasceu = useSharedValue(reduzido ? 1 : 0);
  useEffect(() => { nasceu.set(withTiming(1, { duration: 180 })); }, [nasceu]);
  useEffect(() => {
    p.set(reduzido ? (ativo ? 1 : 0) : withSpring(ativo ? 1 : 0, { duration: 380, dampingRatio: 0.65 }));
  }, [ativo, reduzido, p]);
  const estilo = useAnimatedStyle(() => ({ opacity: nasceu.get(), transform: [{ translateY: -6 * p.get() }, { scale: 0.9 + nasceu.get() * 0.1 + p.get() * 0.16 }] }));
  const fundo = ativo ? cores.palco : cores.superficie;
  return (
    <Animated.View style={[{ transformOrigin: 'bottom', alignItems: 'center' }, estilo]}>
      <Pressionavel
        testID={`marcador-${m.id}`} vibrar onPress={aoTocar} hitSlop={6} accessibilityState={{ selected: ativo }} accessibilityLabel={`${m.nome}, ${m.rotulo}`}
        style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 4, paddingRight: 11, borderRadius: 20, backgroundColor: fundo, boxShadow: sombra }}>
        <Monograma nome={m.nome} cor={m.cor} lado={32} />
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fontes.corpoMedio, fontSize: 13.5, color: ativo ? cores.sobrePalco : cores.texto }}>{m.rotulo}</Text>
      </Pressionavel>
      <View style={{ width: 10, height: 10, marginTop: -6, backgroundColor: fundo, transform: [{ rotate: '45deg' }], zIndex: -1 }} />
    </Animated.View>
  );
}

function CirculoDeArea({ area, u, forte }: { area: Area; u: number; forte: boolean }) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const p = useSharedValue(reduzido ? 1 : 0);
  useEffect(() => { p.set(reduzido ? 1 : withSpring(1, { duration: 520, dampingRatio: 0.9 })); }, [p, reduzido]);
  const estilo = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ scale: 0.3 + 0.7 * p.get() }] }));
  const r = area.km * mundo.porKm * u;
  const cor = area.cor === undefined ? cores.acao : corDoParceiro(area.cor);
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: area.x * u - r, top: area.y * u - r, width: r * 2, height: r * 2 }, estilo]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: cor, opacity: forte ? 0.16 : 0.13 }]} />
      <View style={[StyleSheet.absoluteFill, { borderRadius: r, borderWidth: forte ? 2 : 1, borderStyle: forte ? 'dashed' : 'solid', borderColor: cor, opacity: 0.8 }]} />
    </Animated.View>
  );
}

type Props = {
  marcadores?: Marcador[]; selecionado?: string | null; aoSelecionar?: (id: string) => void;
  /** Bairro do cliente. É o centro do bairro, nunca a casa. */
  onde?: { x: number; y: number; nome: string };
  areas?: Area[]; areaForte?: boolean; pontos?: PontoDoMapa[]; aoTocarPonto?: (id: string) => void;
  foco: Foco; topo?: number; baixo?: number;
  /** Miniatura parada, sem gestos nem controles. */
  parado?: boolean;
  aoTocar?: (x: number, y: number) => void;
};

/** Mapa vetorial de Natal feito com dados do OpenStreetMap. Funciona sem internet, sem chave e sem custo. */
export function Mapa({ marcadores = [], selecionado = null, aoSelecionar, onde, areas = [], areaForte = true, pontos = [], aoTocarPonto, foco, topo = 0, baixo = 0, parado, aoTocar }: Props) {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const mar = (useColorScheme() === 'dark' ? escuro : claro).agua;
  // Uma folha grande, desenhada uma vez. O limite evita imagem maior que a memória do aparelho aceita.
  const largura = parado ? 620 : Math.min(1000, 3000 / PixelRatio.get());
  const altura = (largura * mundo.altura) / mundo.largura;
  const u = largura / mundo.largura;
  const [vista, setVista] = useState({ l: 0, a: 0 });
  const [nivel, setNivel] = useState(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const s = useSharedValue(1);
  const camera = { tx, ty, s, u };
  const { l, a } = vista;
  const menor = l ? Math.max(l / largura, a / altura, 0.36) : 1;
  const maior = parado ? 4 : 2.2;
  const chao = a - baixo;

  const mover = (x: number, y: number, escala: number, animar: boolean) => {
    const e = Math.min(maior, Math.max(menor, escala));
    const alvo = {
      x: Math.min(0, Math.max(l - largura * e, l / 2 - x * u * e)),
      y: Math.min(topo, Math.max(chao - altura * e, topo + (chao - topo) / 2 - y * u * e)),
    };
    const mola = (v: number) => (animar && !reduzido ? withSpring(v, { duration: 560, dampingRatio: 1 }) : v);
    s.set(mola(e));
    tx.set(mola(alvo.x));
    ty.set(mola(alvo.y));
  };
  const aberto = useSharedValue(false);
  useEffect(() => {
    if (!l) return;
    const cabe = foco.km ? (Math.min(l, chao - topo) * 0.92) / (2 * foco.km * mundo.porKm * u) : Math.max(s.get(), 0.9);
    mover(foco.x, foco.y, cabe, aberto.get());
    aberto.set(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foco.chave, l, a]);

  useAnimatedReaction(() => Math.round(s.get() * 8) / 8, (v, antes) => {
    if (v !== antes) scheduleOnRN(setNivel, v);
  });

  const parar = () => {
    'worklet';
    cancelAnimation(tx); cancelAnimation(ty); cancelAnimation(s);
  };
  const arrastar = usePanGesture({
    enabled: !parado, minDistance: 6, onBegin: parar,
    onUpdate: (e) => {
      // Fora da borda o mapa resiste, em vez de travar.
      const foraX = tx.get() > 0 || tx.get() < l - largura * s.get();
      const foraY = ty.get() > topo || ty.get() < chao - altura * s.get();
      tx.set(tx.get() + e.changeX * (foraX ? 0.3 : 1));
      ty.set(ty.get() + e.changeY * (foraY ? 0.3 : 1));
    },
    onDeactivate: (e) => {
      const solta = (v: SharedValue<number>, min: number, max: number, velocidade: number) => {
        'worklet';
        if (v.get() > max || v.get() < min) v.set(withSpring(Math.min(max, Math.max(min, v.get())), { duration: 320, dampingRatio: 1 }));
        else if (!reduzido) v.set(withDecay({ velocity: velocidade, clamp: [min, max] }));
      };
      solta(tx, l - largura * s.get(), 0, e.velocityX);
      solta(ty, chao - altura * s.get(), topo, e.velocityY);
    },
  });
  const pinca = usePinchGesture({
    enabled: !parado, onBegin: parar,
    onUpdate: (e) => {
      const nova = Math.min(maior, Math.max(menor, s.get() * e.scaleChange));
      const k = nova / s.get();
      tx.set(Math.min(0, Math.max(l - largura * nova, e.focalX - (e.focalX - tx.get()) * k)));
      ty.set(Math.min(topo, Math.max(chao - altura * nova, e.focalY - (e.focalY - ty.get()) * k)));
      s.set(nova);
    },
  });
  const toque = useTapGesture({
    enabled: !!aoTocar,
    onDeactivate: (e) => {
      if (aoTocar && !e.canceled) scheduleOnRN(aoTocar, (e.x - tx.get()) / (u * s.get()), (e.y - ty.get()) / (u * s.get()));
    },
  });
  const gestos = useSimultaneousGestures(arrastar, pinca, toque);
  const folha = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: s.get() }] }));

  const ampliar = (vezes: number) => {
    const e = s.get();
    mover((l / 2 - tx.get()) / (u * e), (topo + (chao - topo) / 2 - ty.get()) / (u * e), e * vezes, true);
  };
  const grupos = agrupar(marcadores.map((m) => ({ id: m.id, x: m.x * u * nivel, y: m.y * u * nivel })), 58, selecionado);
  const abrirGrupo = (ids: string[], x: number, y: number) => {
    // No limite do zoom, o grupo passa por cada pessoa.
    if (s.get() >= maior * 0.95) aoSelecionar?.(ids[0]);
    else mover(x / (u * nivel), y / (u * nivel), s.get() * 1.7, true);
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GestureDetector gesture={gestos}>
        <View
          onLayout={(e) => setVista({ l: e.nativeEvent.layout.width, a: e.nativeEvent.layout.height })}
          accessibilityLabel={parado ? 'Mapa da região' : undefined} pointerEvents={parado ? 'none' : 'auto'}
          style={{ flex: 1, overflow: 'hidden', backgroundColor: mar }}>
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: largura, height: altura, transformOrigin: 'top left' }, folha]}>
            <Desenho largura={largura} comNomes={!parado} />
            {areas.map((x) => <CirculoDeArea key={`${x.id}${x.km}`} area={x} u={u} forte={areaForte} />)}
          </Animated.View>
          {l > 0 && onde && (
            <Preso camera={camera} x={onde.x} y={onde.y} acima={1}>
              <View accessible accessibilityLabel={`Seu bairro: ${onde.nome}`} style={{ marginBottom: -17, width: 34, height: 34, borderRadius: 17, backgroundColor: cores.acao, borderWidth: 3, borderColor: cores.superficie, alignItems: 'center', justifyContent: 'center', boxShadow: sombra }}>
                <Icone nome="home" cor="sobreAcao" tamanho={17} />
              </View>
            </Preso>
          )}
          {l > 0 && grupos.map((g) => {
            const m = marcadores.find((x) => x.id === g.ids[0])!;
            const junto = g.ids.length > 1;
            const ativo = m.id === selecionado;
            return (
              <Preso key={g.chave} camera={camera} x={g.x / (u * nivel)} y={g.y / (u * nivel)} acima={ativo ? 9 : junto ? 4 : 5}>
                {junto ? (
                  <Pressionavel
                    testID={`grupo-${g.ids.length}`} vibrar onPress={() => abrirGrupo(g.ids, g.x, g.y)} accessibilityLabel={`${g.ids.length} profissionais juntos. Aproximar`}
                    style={{ marginBottom: -22, width: 46, height: 46, borderRadius: 23, backgroundColor: cores.palco, borderWidth: 3, borderColor: cores.superficie, alignItems: 'center', justifyContent: 'center', boxShadow: sombra }}>
                    <Text allowFontScaling={false} style={{ fontFamily: fontes.marca, fontSize: 18, color: cores.sobrePalco }}>{g.ids.length}</Text>
                  </Pressionavel>
                ) : (
                  <Alfinete m={m} ativo={ativo} aoTocar={() => aoSelecionar?.(m.id)} />
                )}
              </Preso>
            );
          })}
          {l > 0 && pontos.map((p) => (
            <Preso key={p.id} camera={camera} x={p.x} y={p.y} acima={7}>
              <Pressionavel
                accessibilityLabel={p.nome} onPress={() => aoTocarPonto?.(p.id)} hitSlop={6}
                style={{ marginBottom: -19, width: 38, height: 38, borderRadius: 13, backgroundColor: p.urgente ? cores.erro : cores.acao, borderWidth: 3, borderColor: cores.superficie, alignItems: 'center', justifyContent: 'center', boxShadow: sombra }}>
                <Icone nome={p.icone} cor={p.urgente ? 'fundoErro' : 'sobreAcao'} tamanho={18} />
              </Pressionavel>
            </Preso>
          ))}
          {!parado && (
            <View style={{ position: 'absolute', right: 12, bottom: baixo + 36, borderRadius: 24, backgroundColor: cores.superficie, boxShadow: sombra }}>
              <BotaoIcone icone="plus" nome="Aproximar mapa" onPress={() => ampliar(1.5)} />
              <BotaoIcone icone="minus" nome="Afastar mapa" onPress={() => ampliar(1 / 1.5)} />
              <BotaoIcone icone="crosshairs-gps" nome="Voltar ao meu bairro" onPress={() => mover((onde ?? foco).x, (onde ?? foco).y, 1, true)} />
            </View>
          )}
          <View pointerEvents="none" style={{ position: 'absolute', left: 10, bottom: baixo + 26, paddingHorizontal: 6, borderRadius: 6, backgroundColor: cores.superficie, opacity: 0.85 }}>
            <Texto tipo="apoio" cor="suave" maxFontSizeMultiplier={1} style={{ fontSize: 10, lineHeight: 15 }}>© OpenStreetMap</Texto>
          </View>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
