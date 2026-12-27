import { router } from 'expo-router';
import { View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { encerrado, passosDoPedido, textoDaSituacao } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { GradePecas } from '@/recursos/GradePecas';
import { SeloDemo } from '@/recursos/SeloDemo';
import { continuarPedido } from '@/recursos/pedir';
import { Cartao, Costura, Icone, Linha, Marca, Pressionavel, Tela, Texto, espaco, raio, useCores } from '@/ui';

export default function Inicio() {
  const cores = useCores();
  const pecas = useRascunho((s) => s.rascunho.pecas);
  const { dados } = useConsulta(servidor.cliente.pedidos);
  const ativo = dados?.find((p) => !encerrado(p.situacao));
  const parte = ativo ? passosDoPedido(ativo.situacao).findIndex((p) => p.estado === 'atual') / 4 : 0;

  return (
    <Tela aba topo={<Marca />} direita={<SeloDemo />}>
      {ativo && (
        <Pressionavel
          onPress={() => router.push(`/pedido/${ativo.id}`)}
          accessibilityLabel={`${textoDaSituacao[ativo.situacao].titulo}. ${nomeDoDia(ativo.horario.data, new Date())}, ${textoDaJanela(ativo.horario)}. Abrir pedido`}
          style={{ backgroundColor: cores.superficie, borderRadius: raio.cartao, borderWidth: 1, borderColor: cores.linha, padding: espaco.g, gap: espaco.p }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: espaco.p }}>
            <View style={{ flex: 1 }}>
              <Texto tipo="forte">{textoDaSituacao[ativo.situacao].titulo}</Texto>
              <Texto tipo="apoio" cor="suave">{`${nomeDoDia(ativo.horario.data, new Date())}, ${textoDaJanela(ativo.horario)}`}</Texto>
            </View>
            <Icone nome="chevron-right" cor="suave" />
          </View>
          <Costura parte={parte} nos={5} rotulo="Andamento do pedido" />
        </Pressionavel>
      )}
      {pecas.length > 0 && (
        <Cartao>
          <Linha testID="continuar" icone="pencil-outline" titulo="Continuar pedido" apoio={resumirPecas(pecas)} onPress={continuarPedido} />
        </Cartao>
      )}
      <Texto tipo="titulo">O que vamos limpar?</Texto>
      <GradePecas />
      <Pressionavel
        testID="sos"
        onPress={() => router.push('/sos')}
        accessibilityLabel="SOS Mancha. Derramou agora? Veja o que fazer"
        style={{ backgroundColor: cores.traco === '#09292B' ? '#09292B' : cores.superficie, borderRadius: raio.cartao, padding: espaco.g, flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
        <Icone nome="water-alert-outline" cor="destaque" tamanho={28} />
        <View style={{ flex: 1 }}>
          <Texto tipo="forte" style={{ color: '#F1F6F5' }}>Derramou agora?</Texto>
          <Texto tipo="apoio" style={{ color: '#A9C4C4' }}>SOS Mancha</Texto>
        </View>
        <Icone nome="chevron-right" cor="destaque" />
      </Pressionavel>
    </Tela>
  );
}
