import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Botao, Costura, Icone, Tela, Texto, espaco, useCores } from '@/ui';

export default function Enviado() {
  const { id, numero } = useLocalSearchParams<{ id: string; numero: string }>();
  const cores = useCores();
  const [parte, setParte] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setParte(0.125), 200);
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
    <Tela
      rodape={
        <>
          <Botao testID="ver-pedido" titulo="Acompanhar pedido" onPress={() => router.replace(`/pedido/${id}`)} />
          <Botao tipo="texto" titulo="Voltar ao início" onPress={() => router.dismissTo('/')} />
        </>
      }>
      <View style={{ flex: 1, justifyContent: 'center', gap: espaco.g }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: cores.destaque, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="check" cor="sobreDestaque" tamanho={40} />
        </View>
        <Texto tipo="titulo" accessibilityLiveRegion="polite">Pedido enviado</Texto>
        <Texto tipo="secao" cor="suave" testID="numero">{numero}</Texto>
        <Costura parte={parte} nos={5} rotulo="Primeira de cinco etapas" />
        <Texto>Agora conferimos as peças e enviamos o valor. A visita só é confirmada depois do seu aceite.</Texto>
      </View>
    </Tela>
  );
}
