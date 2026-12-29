import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useColorScheme, useWindowDimensions, type TextInputInstance } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { celularValido, lerCelular } from '@/dados/entrada';
import { nomeDaRede, redes, type Rede } from '@/dados/redes';
import { formatarCelular } from '@/dominio/area';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import { confirmarCodigo, corrigirCelular, criarConta, entrarPelaRede, pedirCodigo, redesNaTela, useEntrada } from '@/estado/conta';
import { Aviso, Botao, BotaoIcone, Campo, Entra, Marca, Texto, espaco, margem, useCores } from '@/ui';
import { jaAbriu } from './Abertura';

type Caminho = 'entrar' | 'parceiro';
const sai = Easing.bezier(0.23, 1, 0.32, 1);
const vai = Easing.bezier(0.77, 0, 0.175, 1);

/** Parede, chão e a poltrona na cor da marca. A imagem é nossa, feita em `animacoes/`. */
function Cena({ altura }: { altura: number }) {
  const escuro = useColorScheme() === 'dark';
  const cores = useCores();
  const { width } = useWindowDimensions();
  const reduzido = useReducedMotion();
  const chegada = useSharedValue(reduzido ? 1 : 0);
  useEffect(() => { chegada.set(withDelay(jaAbriu() ? 0 : 1300, withTiming(1, { duration: 900, easing: sai }))); }, [chegada]);
  const poltrona = useAnimatedStyle(() => ({ opacity: Math.min(1, chegada.get() * 2), transform: [{ translateY: (1 - chegada.get()) * 40 }, { scale: 0.94 + chegada.get() * 0.06 }] }));
  const [alto, meio, rodape, chao] = escuro ? ['#17484C', '#1C575B', '#20666A', '#103538'] : ['#A9C6D6', '#C4D8E3', '#D3E1E9', '#EEF2F5'];
  const lado = Math.min(width * 1.02, altura * 0.98);
  return (
    <View style={{ height: altura, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="fundo" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={alto} /><Stop offset="0.48" stopColor={meio} /><Stop offset="0.7" stopColor={rodape} />
            <Stop offset="0.703" stopColor={chao} /><Stop offset="0.95" stopColor={cores.superficie} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fundo)" />
      </Svg>
      <Animated.View style={[{ width: lado, height: lado, marginBottom: -lado * 0.04 }, poltrona]}><Image source={require('../../assets/images/poltrona.webp')} contentFit="contain" style={{ flex: 1 }} /></Animated.View>
      <Svg width="100%" height={altura * 0.16} style={{ position: 'absolute', bottom: 0 }}>
        <Defs><LinearGradient id="some" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={cores.superficie} stopOpacity={0} /><Stop offset="0.9" stopColor={cores.superficie} /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#some)" />
      </Svg>
    </View>
  );
}

/** Abertura do aplicativo para quem ainda não entrou. Os passos deslizam por cima, da direita. */
export function Entrar({ aoEscolher }: { aoEscolher: (c: Caminho) => void }) {
  const cores = useCores();
  const area = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduzido = useReducedMotion();
  const [caminho, setCaminho] = useState<Caminho | null>(null);
  const [visiveis, setVisiveis] = useState<Rede[]>([]);
  useEffect(() => { void redesNaTela().then(setVisiveis); }, []);
  // Enquanto a abertura cobre a tela, os ícones do topo seguem claros.
  const [livre, setLivre] = useState(jaAbriu);
  useEffect(() => { const t = setTimeout(() => setLivre(true), 1500); return () => clearTimeout(t); }, []);
  const p = useSharedValue(0);
  const abrir = (c: Caminho) => {
    aoEscolher(c);
    setCaminho(c);
    p.set(withTiming(1, { duration: reduzido ? 0 : 420, easing: vai }));
  };
  const fechar = () => {
    corrigirCelular();
    p.set(withTiming(0, { duration: reduzido ? 0 : 320, easing: vai }, (fim) => { if (fim) scheduleOnRN(setCaminho, null); }));
  };
  const inicio = useAnimatedStyle(() => ({ opacity: 1 - p.get() * 0.6, transform: [{ translateX: -p.get() * width * 0.28 }] }));
  const passos = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - p.get()) * width }] }));
  return (
    <View style={{ flex: 1, backgroundColor: cores.superficie, overflow: 'hidden' }}>
      {livre && <StatusBar style="auto" />}
      <Animated.View style={[{ flex: 1 }, inicio]} importantForAccessibility={caminho ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={!!caminho} pointerEvents={caminho ? 'none' : 'auto'}>
        <ScrollView bounces={false} contentContainerStyle={{ flexGrow: 1 }}>
          <Cena altura={Math.max(260, height * 0.55)} />
          <View style={{ flex: 1, justifyContent: 'space-between', paddingHorizontal: margem + 4, paddingBottom: area.bottom + espaco.p, gap: espaco.gg }}>
            <Entra ordem={jaAbriu() ? 1 : 30} style={{ alignItems: 'center', gap: espaco.p, paddingTop: espaco.m }}>
              <Marca tamanho={32} noClaro />
              <Texto cor="suave">Para a equipe e os parceiros</Texto>
            </Entra>
            <Entra ordem={jaAbriu() ? 3 : 32} style={{ gap: espaco.m }}>
              <Botao testID="entrar" tipo="preto" titulo="Entrar" onPress={() => abrir('entrar')} />
              <Botao testID="criar" tipo="vazado" titulo="Quero ser parceiro" onPress={() => abrir('parceiro')} />
              <Botao tipo="texto" titulo="Como usamos seus dados" onPress={() => router.push('/privacidade')} />
            </Entra>
          </View>
        </ScrollView>
      </Animated.View>
      {caminho && (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: cores.superficie }, passos]}><Passos caminho={caminho} visiveis={visiveis} fechar={fechar} /></Animated.View>
      )}
    </View>
  );
}

/** Segundos até a hora marcada. O leitor de tela não ouve a contagem. */
function useFalta(ate?: string) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!ate) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ate]);
  return ate ? Math.max(0, Math.ceil((Date.parse(ate) - agora) / 1000)) : 0;
}

/** As três marcas lado a lado e o "ou", antes do celular. */
function Redes({ visiveis, desligado, escolher }: { visiveis: Rede[]; desligado: boolean; escolher: (r: Rede) => void }) {
  const cores = useCores();
  return (
    <View style={{ gap: espaco.g, marginBottom: espaco.p }}>
      <View style={{ flexDirection: 'row', gap: espaco.m }}>
        {redes.filter((r) => visiveis.includes(r.rede)).map((r) => (
          <Pressable
            key={r.rede} testID={`rede-${r.rede}`} accessibilityRole="button" accessibilityLabel={`Entrar com ${r.nome}`} disabled={desligado} onPress={() => escolher(r.rede)}
            style={({ pressed }) => ({ flex: 1, minHeight: 58, borderRadius: 18, borderWidth: 1, borderColor: cores.linha, alignItems: 'center', justifyContent: 'center', opacity: desligado ? 0.6 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
          >
            <Svg width={24} height={24} viewBox={r.quadro}>{r.tracos.map(([d, cor]) => <Path key={d} d={d} fill={cor ?? cores.texto} />)}</Svg>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
        <View style={{ flex: 1, height: 1, backgroundColor: cores.linha }} />
        <Texto tipo="apoio" cor="suave">ou</Texto>
        <View style={{ flex: 1, height: 1, backgroundColor: cores.linha }} />
      </View>
    </View>
  );
}

/** Celular, código e, em conta nova, o nome. Sem senha. */
function Passos({ caminho, visiveis, fechar }: { caminho: Caminho; visiveis: Rede[]; fechar: () => void }) {
  const area = useSafeAreaInsets();
  const { celular, pedido, confirmada } = useEntrada();
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const [ocupado, setOcupado] = useState<'seguir' | 'reenviar' | 'rede' | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [rede, setRede] = useState<Rede | null>(null);
  const trava = useRef(false);
  const falta = useFalta(pedido?.reenviarEm);
  const etapa = confirmada ? 'nome' : pedido ? 'codigo' : 'celular';

  // O teclado sobe depois que o passo chega: junto com o deslize, a tela engasga.
  const campo = useRef<TextInputInstance>(null);
  const escolhe = etapa === 'celular' && visiveis.length > 0;
  useEffect(() => {
    if (escolhe) return;
    const t = setTimeout(() => campo.current?.focus(), etapa === 'celular' ? 460 : 120);
    return () => clearTimeout(t);
  }, [etapa, escolhe]);

  const fazer = async (qual: 'seguir' | 'reenviar' | 'rede', acao: () => Promise<unknown>, comRede: Rede | null = null) => {
    if (trava.current) return;
    setRede(comRede);
    trava.current = true;
    setOcupado(qual);
    setErro(null);
    try {
      await acao();
    } catch (e) {
      setErro(e);
      if (e instanceof ErroApp && e.codigo !== 'ENTRADA_INDISPONIVEL') setCodigo('');
    } finally {
      trava.current = false;
      setOcupado(null);
    }
  };
  const mandar = (qual: 'seguir' | 'reenviar') => { setCodigo(''); void fazer(qual, pedirCodigo); };
  const digitar = (t: string) => {
    const c = t.replace(/\D/g, '').slice(0, 6);
    setCodigo(c);
    setErro(null);
    // Colar ou preencher sozinho já confirma, sem mais um toque.
    if (c.length === 6 && codigo.length < 6) void fazer('seguir', () => confirmarCodigo(c));
  };
  const recuar = () => {
    setErro(null);
    setCodigo('');
    if (etapa === 'celular') fechar();
    else corrigirCelular();
  };
  useEffect(() => {
    const b = BackHandler.addEventListener('hardwareBackPress', () => { recuar(); return true; });
    return () => b.remove();
  });
  const texto = !erro ? undefined : rede && erro instanceof ErroApp && erro.codigo === 'REDE_DESLIGADA' ? `Entrar com ${nomeDaRede(rede)} ainda não está ligado. Use o celular.` : mensagemDe(erro);
  const novo = caminho === 'parceiro';
  const titulo = { celular: novo ? 'Vamos trabalhar juntos?' : 'Que bom te ver de novo', codigo: 'Qual é o código?', nome: 'Como a gente te chama?' }[etapa];
  const apoio = { celular: undefined, codigo: `Enviado ${pedido?.canal === 'whatsapp' ? 'pelo WhatsApp ' : ''}para o número com final ${(pedido?.celular ?? '').slice(-4)}.`, nome: undefined }[etapa];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: area.top + espaco.p, paddingBottom: area.bottom + espaco.g, paddingHorizontal: margem + 4 }}>
        <View style={{ marginLeft: -espaco.m }}><BotaoIcone testID="recuar" icone="arrow-left" nome="Voltar" onPress={recuar} /></View>
        <Entra key={etapa} style={{ flex: 1, gap: espaco.gg, paddingTop: espaco.gg }}>
          <View style={{ gap: espaco.p }}>
            <Texto tipo="titulo" accessibilityRole="header" style={{ fontSize: 38, lineHeight: 43, letterSpacing: -1 }}>{titulo}</Texto>
            {!!apoio && <Texto cor="suave">{apoio}</Texto>}
          </View>
          {etapa === 'celular' && (
            <View style={{ gap: espaco.p }}>
              {visiveis.length > 0 && <Redes visiveis={visiveis} desligado={!!ocupado} escolher={(r) => void fazer('rede', () => entrarPelaRede(r), r)} />}
              {!!rede && !!texto && <Aviso tom="erro" texto={texto} />}
              <Campo
                testID="celular-entrada" ref={campo} cheio grande rotulo="Celular com DDD" placeholder="(84) 90000-0000" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" returnKeyType="done"
                value={formatarCelular(celular)} onChangeText={(t) => { useEntrada.setState({ celular: lerCelular(t) }); setErro(null); }}
              />
              {!rede && !!texto && <Aviso tom="erro" texto={texto} />}
              <Botao testID="receber-codigo" tipo="preto" titulo="Receber código" ocupado={ocupado === 'seguir'} desligado={!celularValido(celular)} porque="Confira o DDD e os 9 números" onPress={() => mandar('seguir')} />
            </View>
          )}
          {etapa === 'codigo' && (
            <View style={{ gap: espaco.p }}>
              <Campo
                testID="codigo" ref={campo} cheio grande rotulo="Código de 6 números" keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" returnKeyType="done"
                value={codigo} onChangeText={digitar} erro={texto}
              />
              <Botao testID="confirmar-codigo" tipo="preto" titulo="Confirmar" ocupado={ocupado === 'seguir'} desligado={codigo.length < 6} porque="O código tem 6 números" onPress={() => void fazer('seguir', () => confirmarCodigo(codigo))} />
              {falta > 0
                ? <View style={{ minHeight: 48, justifyContent: 'center' }}><Texto tipo="apoio" cor="suave" style={{ textAlign: 'center' }} accessibilityLabel="Você poderá pedir outro código em instantes">{`Outro código em ${falta} s`}</Texto></View>
                : <Botao testID="reenviar" tipo="texto" titulo="Mandar outro código" ocupado={ocupado === 'reenviar'} onPress={() => mandar('reenviar')} />}
            </View>
          )}
          {etapa === 'nome' && (
            <View style={{ gap: espaco.p }}>
              <Campo testID="nome-conta" ref={campo} cheio grande rotulo="Seu nome" autoComplete="name" textContentType="name" autoCapitalize="words" maxLength={60} value={nome} onChangeText={(t) => { setNome(t); setErro(null); }} />
              {!!texto && <Aviso tom="erro" texto={texto} />}
              <Botao testID="criar-conta" tipo="preto" titulo="Criar conta" ocupado={ocupado === 'seguir'} desligado={nome.trim().length < 2} porque="Escreva seu nome" onPress={() => void fazer('seguir', () => criarConta(nome))} />
            </View>
          )}
        </Entra>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
