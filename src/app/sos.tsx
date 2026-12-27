import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { catalogo, tiposDePeca } from '@/dominio/catalogo';
import { orientar, type Causa, type TecidoSos, type Tempo } from '@/dominio/sos';
import type { TipoPeca } from '@/dominio/tipos';
import { Animacao } from '@/recursos/Animacao';
import { montarPeca } from '@/recursos/pedir';
import { Aviso, Botao, Cartao, Escolha, Icone, Tela, Texto, espaco, type NomeIcone } from '@/ui';

const tempos: { valor: Tempo; nome: string }[] = [{ valor: 'agora', nome: 'Agora' }, { valor: 'hoje', nome: 'Hoje' }, { valor: 'antiga', nome: 'Faz dias' }];
const causas: { valor: Causa; nome: string }[] = [
  { valor: 'bebida', nome: 'Bebida' }, { valor: 'gordura', nome: 'Gordura' }, { valor: 'urina', nome: 'Urina' },
  { valor: 'tinta', nome: 'Tinta' }, { valor: 'nao_sei', nome: 'Não sei' },
];
const tecidos: { valor: TecidoSos; nome: string }[] = [{ valor: 'tecido', nome: 'Tecido' }, { valor: 'couro', nome: 'Couro' }, { valor: 'nao_sei', nome: 'Não sei' }];

function Lista({ titulo, itens, icone, cor }: { titulo: string; itens: string[]; icone: NomeIcone; cor: 'certo' | 'erro' }) {
  return (
    <View style={{ gap: espaco.p, paddingVertical: espaco.m }}>
      <Texto tipo="secao">{titulo}</Texto>
      {itens.map((t) => (
        <View key={t} style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center' }}>
          <Icone nome={icone} cor={cor} tamanho={22} />
          <Texto style={{ flex: 1 }}>{t}</Texto>
        </View>
      ))}
    </View>
  );
}

export default function Sos() {
  const reduzido = useReducedMotion();
  const [tipo, setTipo] = useState<TipoPeca | null>(null);
  const [tempo, setTempo] = useState<Tempo | null>(null);
  const [causa, setCausa] = useState<Causa | null>(null);
  const [tecido, setTecido] = useState<TecidoSos | null>(null);
  const o = tempo && causa && tecido ? orientar({ tempo, causa, tecido }) : null;
  const pedir = () => {
    if (!tipo || !causa || !tecido) return;
    const temTecido = catalogo[tipo].grupos.some((g) => g.chave === 'tecido');
    montarPeca(tipo, { sinais: ['mancha'], opcoes: temTecido ? { tecido } : {}, descricao: tipo === 'outro' ? '' : `Mancha de ${causas.find((c) => c.valor === causa)?.nome.toLowerCase()}` });
  };
  return (
    <Tela voltar titulo="SOS Mancha" rodape={o && <Botao testID="sos-pedir" titulo="Pedir avaliação" desligado={!tipo} onPress={pedir} />}>
      <Escolha titulo="Quando foi?" itens={tempos} marcados={tempo ? [tempo] : []} aoMudar={setTempo} />
      <Escolha titulo="O que caiu?" itens={causas} marcados={causa ? [causa] : []} aoMudar={setCausa} />
      <Escolha titulo="Em qual material?" itens={tecidos} marcados={tecido ? [tecido] : []} aoMudar={setTecido} />
      {o && (
        <Animated.View entering={reduzido ? undefined : FadeInDown.duration(240).withInitialValues({ transform: [{ translateY: 16 }] })} style={{ gap: espaco.g }}>
          <Aviso tom="atencao" texto="Dicas provisórias, ainda sem aprovação da Eco Jato." />
          {o.caminho === 'agora' && <Animacao nome="pressionar" largura={240} descricao="Pano seco desce e pressiona a mancha, sem esfregar" />}
          <Cartao>
            <Lista titulo={o.caminho === 'agora' ? 'Faça agora' : 'Melhor avaliar'} itens={o.faca} icone="check" cor="certo" />
            <Lista titulo="Evite" itens={o.evite} icone="close" cor="erro" />
          </Cartao>
          <Escolha titulo="Em qual peça foi?" itens={tiposDePeca.map((t) => ({ valor: t, nome: catalogo[t].nome }))} marcados={tipo ? [tipo] : []} aoMudar={setTipo} />
        </Animated.View>
      )}
    </Tela>
  );
}
