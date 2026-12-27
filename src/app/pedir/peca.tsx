import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { catalogo, descreverPeca, faltaEscolher, nomeDoTecido } from '@/dominio/catalogo';
import { guardarPeca } from '@/dominio/rascunho';
import type { Peca, Sinal } from '@/dominio/tipos';
import { useRascunho } from '@/estado/rascunho';
import { SeloDemo } from '@/recursos/SeloDemo';
import { passos } from '@/recursos/pedir';
import { Botao, Campo, Contador, DesenhoPeca, Escolha, Etiqueta, Tela, Texto, Vazio, espaco } from '@/ui';

const sinais: { valor: Sinal; nome: string }[] = [
  { valor: 'mancha', nome: 'Mancha' },
  { valor: 'dano', nome: 'Rasgo ou parte solta' },
];

export default function MontarPeca() {
  const { emEdicao: peca, editar, alterar, rascunho } = useRascunho();
  const [tentou, setTentou] = useState(false);
  const reduzido = useReducedMotion();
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
      rodape={
        <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center' }}>
          <Contador valor={peca.quantidade} nome={catalogo[peca.tipo].plural} aoMudar={(quantidade) => mudar({ quantidade })} />
          <View style={{ flex: 1 }}><Botao testID="salvar-peca" titulo={jaNaLista ? 'Salvar' : 'Adicionar'} onPress={salvar} /></View>
        </View>
      }>
      <Etiqueta style={{ alignItems: 'center', gap: espaco.mini }}>
        <Animated.View style={{ marginTop: -espaco.m }} key={JSON.stringify([peca.opcoes, peca.sinais])} entering={reduzido ? undefined : FadeIn.duration(160)}>
          <DesenhoPeca peca={peca} largura={196} />
        </Animated.View>
        <Texto tipo="secao" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">{descreverPeca(peca)}</Texto>
        <Texto tipo="apoio" cor="suave">{nomeDoTecido(peca) ?? ' '}</Texto>
      </Etiqueta>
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
