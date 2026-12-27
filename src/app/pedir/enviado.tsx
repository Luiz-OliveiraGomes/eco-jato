import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useParceiros } from '@/parceiros/estado/mundo';
import { Animacao } from '@/recursos/Animacao';
import { Bilhete, Bolhas, Costura, Entra, Pressionavel, Texto, espaco, margem, useCores } from '@/ui';

export default function Enviado() {
  const { id, numero } = useLocalSearchParams<{ id: string; numero: string }>();
  const cores = useCores();
  const area = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [parte, setParte] = useState(0);
  const parceiros = useParceiros((s) => s.ligado);
  useEffect(() => {
    useParceiros.getState().escolher(null);
    const t = setTimeout(() => setParte(0.125), 1300);
    const voltar = BackHandler.addEventListener('hardwareBackPress', () => {
      router.dismissTo('/');
      return true;
    });
    return () => {
      clearTimeout(t);
      voltar.remove();
    };
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: cores.palco, paddingTop: area.top, paddingBottom: area.bottom + espaco.g, paddingHorizontal: margem }}>
      <Bolhas altura={height * 0.9} vezes={2} todas />
      <View style={{ flex: 1, justifyContent: 'center', gap: espaco.gg, width: '100%', maxWidth: 440, alignSelf: 'center' }}>
        <Entra ordem={1}>
          <Texto tipo="titulo" cor="sobrePalco" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>Pedido enviado</Texto>
          <Texto cor="palcoSuave" style={{ textAlign: 'center' }}>{parceiros ? 'O profissional recebeu o convite.' : 'Agora conferimos e enviamos o valor.'}</Texto>
        </Entra>
        <Entra ordem={3}>
          <Bilhete
            atras="palco"
            canhoto={
              <View style={{ gap: espaco.m }}>
                <Costura parte={parte} nos={5} rotulo="Primeira de cinco etapas" />
                <Texto tipo="apoio" cor="suave" style={{ textAlign: 'center' }}>{parceiros ? 'A visita só vale depois da confirmação.' : 'A visita só é confirmada depois do seu aceite.'}</Texto>
              </View>
            }>
            <Animacao nome="enviado" largura={230} descricao="Etiqueta do pedido costurada" />
            <Texto tipo="titulo" testID="numero" style={{ textAlign: 'center' }}>{numero}</Texto>
          </Bilhete>
        </Entra>
      </View>
      <View style={{ gap: espaco.p, width: '100%', maxWidth: 440, alignSelf: 'center' }}>
        <Pressionavel testID="ver-pedido" accessibilityLabel="Acompanhar pedido" onPress={() => router.replace(`/pedido/${id}`)} style={{ minHeight: 56, borderRadius: 28, backgroundColor: cores.superficie, alignItems: 'center', justifyContent: 'center' }}>
          <Texto tipo="forte" cor="acao">Acompanhar pedido</Texto>
        </Pressionavel>
        <Pressionavel accessibilityLabel="Voltar ao início" onPress={() => router.dismissTo('/')} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Texto tipo="forte" cor="sobrePalco">Voltar ao início</Texto>
        </Pressionavel>
      </View>
    </View>
  );
}
