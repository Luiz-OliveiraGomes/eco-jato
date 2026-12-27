import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import type { EstadoRede } from '@/dados/servidor-demo';
import { servidor, useDemo } from '@/estado/demo';
import { useEquipe } from '@/estado/equipe';
import { useRascunho } from '@/estado/rascunho';
import { limparParceiros, useParceiros } from '@/parceiros/estado/mundo';
import { LinhaParceiro, OpcaoParceiros } from '@/parceiros/ui/PainelDeTestes';
import { Aviso, Botao, Cartao, Divisor, Escolha, Linha, Tela, Texto, useCores } from '@/ui';

const redes: { valor: EstadoRede; nome: string }[] = [
  { valor: 'normal', nome: 'Normal' }, { valor: 'sem_rede', nome: 'Sem internet' }, { valor: 'resposta_perdida', nome: 'Cai no envio' },
];

export default function Demonstracao() {
  const cores = useCores();
  const { rede, precosDeExemplo, mudar } = useDemo();
  const horario = useRascunho((s) => s.rascunho.horario);
  const comParceiros = useParceiros((x) => x.ligado);
  const [recado, setRecado] = useState<string | null>(null);
  const abrir = (destino: '/' | '/gestao' | '/equipe') => {
    router.dismissTo('/');
    if (destino !== '/') router.push(destino);
  };
  const ocupar = () => {
    if (!horario) return;
    servidor.demo.ocupar(horario).then(() => setRecado('Pronto. Outra pessoa ficou com esse horário.'), (e: unknown) => setRecado(mensagemDe(e)));
  };
  const recomecar = () =>
    Alert.alert('Apagar os dados de teste?', 'Pedidos e rascunho desta demonstração voltam ao começo.', [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Apagar', style: 'destructive',
        onPress: () => {
          mudar({ rede: 'normal' });
          useRascunho.getState().descartar();
          useEquipe.setState({ copia: null, fila: [], recusadas: 0 });
          limparParceiros();
          void servidor.demo.recomecar().then(() => setRecado('Demonstração reiniciada.'));
        },
      },
    ]);
  return (
    <Tela voltar titulo="Demonstração">
      <Aviso tom="atencao" texto="Tudo é fictício e fica neste aparelho. As telas de acesso servem para testar, não protegem dados." />
      {recado && <Aviso tom="certo" texto={recado} />}
      <Cartao>
        <Linha testID="ver-cliente" icone="account-outline" titulo="Cliente" apoio="Pede e acompanha" onPress={() => abrir('/')} />
        <Divisor />
        <Linha testID="ver-gestao" icone="clipboard-check-outline" titulo="Gestão" apoio="Analisa e define valor" onPress={() => abrir('/gestao')} />
        <Divisor />
        <Linha testID="ver-equipe" icone="spray-bottle" titulo="Equipe" apoio="Agenda do dia e execução" onPress={() => abrir('/equipe')} />
        <LinhaParceiro />
      </Cartao>
      <OpcaoParceiros avisar={setRecado} />
      <Escolha titulo="Internet simulada" itens={redes} marcados={[rede]} aoMudar={(v) => mudar({ rede: v })} />
      {/* A rede de parceiros já trabalha com preços inventados. */}
      {!comParceiros && (
        <Cartao>
          <Linha
            icone="tag-outline" titulo="Preços inventados" apoio="Desligado: Sob consulta"
            direita={<Switch accessibilityLabel="Preços inventados" value={precosDeExemplo} onValueChange={(v) => mudar({ precosDeExemplo: v })} trackColor={{ true: cores.acao, false: cores.borda }} thumbColor={cores.superficie} />}
          />
        </Cartao>
      )}
      {horario && (
        <View>
          <Botao testID="ocupar" tipo="contorno" titulo="Tomar meu horário escolhido" onPress={ocupar} />
          <Texto tipo="apoio" cor="suave" style={{ textAlign: 'center', marginTop: 4 }}>{`${nomeDoDia(horario.data, new Date())}, ${textoDaJanela(horario)}`}</Texto>
        </View>
      )}
      <Botao tipo="perigo" titulo="Recomeçar demonstração" onPress={recomecar} />
    </Tela>
  );
}
