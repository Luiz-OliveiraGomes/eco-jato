import { useLocalSearchParams } from 'expo-router';
import { Keyboard, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { consultarCep, formatarCep, soNumeros } from '@/dominio/area';
import { resumirPecas } from '@/dominio/catalogo';
import { estimar, textoDoValor } from '@/dominio/estimativa';
import { useTabela } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { SeloDemo } from '@/recursos/SeloDemo';
import { avancar, passos } from '@/recursos/pedir';
import { Aviso, Botao, Campo, Etiqueta, Icone, Tela, Texto, espaco } from '@/ui';

export default function Local() {
  const daRevisao = useLocalSearchParams<{ de?: string }>().de === 'revisao';
  const reduzido = useReducedMotion();
  const tabela = useTabela();
  const { rascunho, alterar } = useRascunho();
  const area = consultarCep(rascunho.endereco.cep);
  const valor = estimar(rascunho.pecas, tabela);
  const podeSeguir = area.estado === 'atende' || area.estado === 'confirmar';

  return (
    <Tela
      voltar
      direita={<SeloDemo curto />}
      passo={{ atual: passos.local, total: passos.total }}
      titulo="Onde fica?"
      rodape={<Botao testID="continuar-local" titulo={daRevisao ? 'Voltar à revisão' : 'Continuar'} desligado={!podeSeguir} onPress={() => avancar(daRevisao, 'fotos')} />}>
      <Campo
        testID="cep" grande rotulo="CEP" placeholder="59000-000" keyboardType="number-pad" autoComplete="postal-code" maxLength={9}
        value={formatarCep(rascunho.endereco.cep)}
        onChangeText={(t) => {
          const cep = soNumeros(t, 8);
          const nova = consultarCep(cep);
          if (nova.estado === 'atende' || nova.estado === 'confirmar') Keyboard.dismiss();
          alterar((r) => ({ ...r, endereco: { ...r.endereco, cep, cidade: nova.estado === 'atende' ? nova.cidade : '' } }));
        }}
        erro={area.estado === 'fora' ? 'Ainda não chegamos aí. Confira o número.' : undefined}
      />
      {area.estado === 'confirmar' && <Aviso tom="atencao" texto="Pode seguir. Vamos conferir se atendemos esse endereço." />}
      {podeSeguir && (
        <Animated.View entering={reduzido ? undefined : FadeInDown.duration(240).withInitialValues({ transform: [{ translateY: 16 }] })}>
          <Etiqueta style={{ gap: espaco.mini }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
              <Icone nome="map-marker-outline" cor="acao" tamanho={20} />
              <Texto tipo="apoio" cor="suave">{area.estado === 'atende' ? area.cidade : 'Endereço a conferir'}</Texto>
            </View>
            <Texto tipo="titulo" testID="valor">{textoDoValor(valor)}</Texto>
            <Texto>{resumirPecas(rascunho.pecas)}</Texto>
            <Texto tipo="apoio" cor={valor.tipo === 'definido' ? 'atencao' : 'suave'}>
              {valor.tipo === 'definido' ? 'Valor inventado para teste.' : 'Você vê o valor e só depois confirma a visita.'}
            </Texto>
          </Etiqueta>
        </Animated.View>
      )}
    </Tela>
  );
}
