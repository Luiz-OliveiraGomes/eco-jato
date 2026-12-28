import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSessao } from '@/estado/sessao';
import { BotaoConta, useAreas } from '@/recursos/Areas';
import { Entrar } from '@/recursos/Entrar';
import { Cartao, Divisor, Linha, Tela, Vazio } from '@/ui';

/** Porta do aplicativo: quem não entrou vê a entrada; quem entrou vai para a sua área. */
export default function Inicio() {
  const { conta, lida } = useSessao();
  const areas = useAreas();
  const [querSerParceiro, setQuer] = useState(false);
  if (!lida) return null;
  if (!conta) return <Entrar aoEscolher={(caminho) => setQuer(caminho === 'parceiro')} />;
  if (areas.length === 1) return <Redirect href={areas[0].rota} />;
  if (!areas.length && querSerParceiro) return <Redirect href="/parceiro/cadastro" />;
  return (
    <Tela titulo={`Oi, ${conta.nome.split(' ')[0]}`} direita={<BotaoConta />}>
      {areas.length ? (
        <Cartao>
          {areas.map((a, i) => <View key={a.titulo}>{i > 0 && <Divisor />}<Linha testID={a.testID} icone={a.icone} titulo={a.titulo} onPress={() => router.push(a.rota)} /></View>)}
        </Cartao>
      ) : (
        <Vazio titulo="Quer trabalhar com a gente?" apoio="Este aplicativo é da equipe e dos parceiros. Para pedir uma limpeza, use o site." acao={{ titulo: 'Quero ser parceiro', onPress: () => router.push('/parceiro/cadastro') }} />
      )}
    </Tela>
  );
}
