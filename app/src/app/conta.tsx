import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { formatarCelular } from '@/dominio/area';
import { mensagemDe } from '@/dominio/erro';
import { pedirExclusao, sair, temRegistroPreso } from '@/estado/conta';
import { useSessao } from '@/estado/sessao';
import { Aviso, Botao, Cartao, Linha, Tela } from '@/ui';

export default function Conta() {
  const { conta, lida } = useSessao();
  const [falha, setFalha] = useState<unknown>(null);
  if (!lida) return null;
  if (!conta) return <Redirect href="/" />;
  const deixar = async () => {
    try {
      await sair();
      // As telas da área saem da frente junto com a conta.
      if (router.canDismiss()) router.dismissAll();
    } catch (e) {
      setFalha(e);
    }
  };
  const confirmarSaida = () =>
    Alert.alert('Sair da conta?', temRegistroPreso() ? 'Há registro de visita sem enviar. Ele fica guardado para quando você voltar com este celular.' : 'Para voltar, use o mesmo celular.', [
      { text: 'Ficar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => void deixar() },
    ]);
  const confirmarExclusao = () =>
    Alert.alert('Pedir a exclusão da conta?', 'A Eco Jato confere se há visita ou pagamento em aberto antes de apagar.', [
      { text: 'Manter conta', style: 'cancel' },
      { text: 'Pedir exclusão', style: 'destructive', onPress: () => void pedirExclusao().catch(setFalha) },
    ]);
  return (
    <Tela voltar titulo={conta.nome} apoio={conta.celular ? formatarCelular(conta.celular) : undefined}>
      {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
      {conta.exclusaoPedida && <Aviso texto="Exclusão pedida. A conta segue aberta até a Eco Jato responder." />}
      <Cartao><Linha icone="shield-check-outline" titulo="Privacidade" apoio="O que guardamos e por quanto tempo" onPress={() => router.push('/privacidade')} /></Cartao>
      <View>
        <Botao testID="sair" tipo="contorno" titulo="Sair" onPress={confirmarSaida} />
        {!conta.exclusaoPedida && <Botao testID="excluir-conta" tipo="perigo" titulo="Pedir exclusão da conta" onPress={confirmarExclusao} />}
      </View>
    </Tela>
  );
}
