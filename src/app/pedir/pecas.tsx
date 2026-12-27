import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import Animated, { FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { catalogo, descreverPeca, resumirPecas, tiposDePeca } from '@/dominio/catalogo';
import { mudarQuantidade, removerPeca } from '@/dominio/rascunho';
import { apagarArquivos } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { SeloDemo } from '@/recursos/SeloDemo';
import { avancar, corrigirPeca, montarPeca, passos } from '@/recursos/pedir';
import { Botao, BotaoIcone, Contador, DesenhoPeca, Etiqueta, Pressionavel, Tela, Texto, Vazio, espaco, margem, raio, useCores } from '@/ui';

export default function Pecas() {
  const cores = useCores();
  const reduzido = useReducedMotion();
  const daRevisao = useLocalSearchParams<{ de?: string }>().de === 'revisao';
  const { rascunho, alterar } = useRascunho();
  const { pecas } = rascunho;

  return (
    <Tela
      voltar={daRevisao ? true : () => router.dismissTo('/')}
      direita={<SeloDemo curto />}
      passo={{ atual: passos.pecas, total: passos.total }}
      titulo="Suas peças"
      rodape={pecas.length > 0 && (
        <>
          <Texto tipo="apoio" cor="suave" style={{ textAlign: 'center' }}>{resumirPecas(pecas)}</Texto>
          <Botao testID="continuar-pecas" titulo={daRevisao ? 'Voltar à revisão' : 'Continuar'} onPress={() => avancar(daRevisao, 'local')} />
        </>
      )}>
      {pecas.length === 0 && <Vazio titulo="Nenhuma peça aqui" apoio="Escolha abaixo o que vamos limpar." />}
      {pecas.map((p) => (
        <Animated.View key={p.id} layout={reduzido ? undefined : LinearTransition.duration(200)} exiting={reduzido ? undefined : FadeOut.duration(140)}>
          <Etiqueta style={{ gap: espaco.p }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
              <DesenhoPeca peca={p} largura={92} />
              <View style={{ flex: 1 }}>
                <Texto tipo="forte">{descreverPeca(p)}</Texto>
                {p.sinais.length > 0 && (
                  <Texto tipo="apoio" cor="atencao">{p.sinais.map((s) => (s === 'mancha' ? 'Com mancha' : 'Com dano')).join(', ')}</Texto>
                )}
              </View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Contador
                valor={p.quantidade}
                nome={catalogo[p.tipo].plural}
                aoMudar={(n) => alterar((r) => mudarQuantidade(r, p.id, n))}
                aoRemover={() => {
                  apagarArquivos(p.fotos.map((f) => f.uri));
                  alterar((r) => removerPeca(r, p.id));
                }}
              />
              <BotaoIcone icone="pencil-outline" cor="acao" nome={`Editar ${descreverPeca(p)}`} onPress={() => corrigirPeca(p)} />
            </View>
          </Etiqueta>
        </Animated.View>
      ))}
      <Texto tipo="forte" style={{ marginTop: espaco.p }}>Mais alguma?</Texto>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margem, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.p }}>
        {tiposDePeca.map((t) => (
          <Pressionavel
            key={t}
            testID={`mais-${t}`}
            vibrar
            onPress={() => montarPeca(t)}
            accessibilityLabel={`Adicionar ${catalogo[t].nome.toLowerCase()}`}
            style={{ width: 112, minHeight: 104, borderRadius: raio.campo, borderWidth: 1, borderColor: cores.linha, backgroundColor: cores.superficie, alignItems: 'center', justifyContent: 'center', padding: espaco.p, gap: espaco.mini }}>
            <DesenhoPeca peca={{ tipo: t, opcoes: {} }} largura={72} />
            <Texto tipo="apoioForte" style={{ textAlign: 'center' }}>{catalogo[t].nome}</Texto>
          </Pressionavel>
        ))}
      </ScrollView>
    </Tela>
  );
}
