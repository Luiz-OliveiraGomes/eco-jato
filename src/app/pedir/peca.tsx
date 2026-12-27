import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { catalogo, descreverPeca, faltaEscolher, nomeDoTecido } from '@/dominio/catalogo';
import { guardarPeca } from '@/dominio/rascunho';
import type { Peca, Sinal } from '@/dominio/tipos';
import { useRascunho } from '@/estado/rascunho';
import { SeloDemo } from '@/recursos/SeloDemo';
import { passos } from '@/recursos/pedir';
import { Botao, Campo, Contador, DesenhoPeca, Escolha, Tela, Texto, Vazio, espaco, raio, useCorDaPeca } from '@/ui';

const sinais: { valor: Sinal; nome: string }[] = [
  { valor: 'mancha', nome: 'Mancha' },
  { valor: 'dano', nome: 'Rasgo ou parte solta' },
];

/** A peça no palco. Dá um pulo curto a cada escolha, para a pessoa ver o que mudou. */
function PecaNoPalco({ peca }: { peca: Peca }) {
  const cor = useCorDaPeca()(peca.tipo);
  const reduzido = useReducedMotion();
  const pulo = useSharedValue(1);
  const escolhas = JSON.stringify([peca.opcoes, peca.sinais]);
  useEffect(() => {
    if (!reduzido) pulo.set(withSequence(withTiming(0.94, { duration: 80 }), withSpring(1, { duration: 360, dampingRatio: 0.55 })));
  }, [escolhas, reduzido, pulo]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: pulo.get() }] }));
  return (
    <View style={{ gap: espaco.m, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 420, height: 176, borderRadius: raio.folha, backgroundColor: cor.fundo, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={estilo}><DesenhoPeca peca={peca} largura={236} /></Animated.View>
      </View>
      <View>
        <Texto tipo="secao" cor="sobrePalco" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">{descreverPeca(peca)}</Texto>
        <Texto tipo="apoio" cor="palcoSuave" style={{ textAlign: 'center' }}>{nomeDoTecido(peca) ?? ' '}</Texto>
      </View>
    </View>
  );
}

export default function MontarPeca() {
  const { emEdicao: peca, editar, alterar, rascunho } = useRascunho();
  const [tentou, setTentou] = useState(false);
  if (!peca) return <Tela voltar><Vazio titulo="Escolha uma peça" acao={{ titulo: 'Ver peças', onPress: () => router.replace('/') }} /></Tela>;

  const jaNaLista = rascunho.pecas.some((p) => p.id === peca.id);
  const falta = tentou ? faltaEscolher(peca) : [];
  const mudar = (m: Partial<Peca>) => editar({ ...peca, ...m });
  const salvar = () => {
    setTentou(true);
    if (faltaEscolher(peca).length) return;
    alterar((r) => guardarPeca(r, peca));
    if (jaNaLista && router.canGoBack()) router.back();
    else router.replace('/pedir/pecas');
  };

  return (
    <Tela
      voltar
      direita={<SeloDemo curto />}
      passo={{ atual: passos.pecas, total: passos.total }}
      palco={<PecaNoPalco peca={peca} />}
      rodape={
        <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center' }}>
          <Contador valor={peca.quantidade} nome={catalogo[peca.tipo].plural} aoMudar={(quantidade) => mudar({ quantidade })} />
          <View style={{ flex: 1 }}><Botao testID="salvar-peca" titulo={jaNaLista ? 'Salvar' : 'Adicionar'} onPress={salvar} /></View>
        </View>
      }>
      {catalogo[peca.tipo].grupos.map((g) => (
        <Escolha
          key={g.chave}
          titulo={g.nome}
          itens={g.opcoes}
          marcados={[peca.opcoes[g.chave]]}
          aoMudar={(v) => mudar({ opcoes: { ...peca.opcoes, [g.chave]: v } })}
          erro={falta.includes(g.chave) ? 'Escolha uma' : undefined}
        />
      ))}
      {peca.tipo === 'outro' && (
        <Campo
          rotulo="Que peça é?" placeholder="Puff, cadeira, banqueta" value={peca.descricao} maxLength={80}
          onChangeText={(descricao) => mudar({ descricao })} erro={falta.includes('descricao') ? 'Escreva o nome da peça' : undefined}
        />
      )}
      <Escolha
        varios
        titulo="Tem algo assim?"
        itens={sinais}
        marcados={peca.sinais}
        aoMudar={(s) => mudar({ sinais: peca.sinais.includes(s) ? peca.sinais.filter((x) => x !== s) : [...peca.sinais, s] })}
      />
    </Tela>
  );
}
