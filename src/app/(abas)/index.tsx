import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { encerrado, passosDoPedido } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { PertoDeVoce } from '@/parceiros/ui/NoCliente';
import { Cena } from '@/recursos/Cena';
import { GradePecas } from '@/recursos/GradePecas';
import { SeloDemo } from '@/recursos/SeloDemo';
import { continuarPedido } from '@/recursos/pedir';
import { useTextoDaSituacao } from '@/parceiros/estado/textos';
import { Cartao, Costura, Entra, Icone, Linha, Marca, Pressionavel, Quadro, Tela, Texto, espaco, margem, raio, sombra, useCores } from '@/ui';

export default function Inicio() {
  const textos = useTextoDaSituacao();
  const cores = useCores();
  const { width } = useWindowDimensions();
  const pecas = useRascunho((s) => s.rascunho.pecas);
  const { dados } = useConsulta(servidor.cliente.pedidos);
  const ativo = dados?.find((p) => !encerrado(p.situacao));
  const parte = ativo ? passosDoPedido(ativo.situacao).findIndex((p) => p.estado === 'atual') / 4 : 0;
  const quando = ativo && `${nomeDoDia(ativo.horario.data, new Date())}, ${textoDaJanela(ativo.horario)}`;

  return (
    <Tela aba topo={<Marca />} direita={<SeloDemo />} titulo="O que vamos limpar?" palco={<View style={{ paddingTop: espaco.m }}><Cena largura={Math.min(width, 460) - margem * 2} /></View>}>
      {ativo && (
        <Entra>
          <Pressionavel
            onPress={() => router.push(`/pedido/${ativo.id}`)}
            accessibilityLabel={`${textos[ativo.situacao].titulo}. ${quando}. Abrir pedido`}
            style={{ backgroundColor: cores.superficie, borderRadius: raio.cartao, boxShadow: sombra, padding: espaco.m, gap: espaco.m }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
              <Quadro peca={ativo.pecas[0]} lado={56} />
              <View style={{ flex: 1 }}>
                <Texto tipo="forte">{textos[ativo.situacao].titulo}</Texto>
                <Texto tipo="apoio" cor="suave">{quando}</Texto>
              </View>
              <Icone nome="chevron-right" cor="suave" />
            </View>
            <Costura parte={parte} nos={5} rotulo="Andamento do pedido" />
          </Pressionavel>
        </Entra>
      )}
      {pecas.length > 0 && (
        <Cartao>
          <Linha testID="continuar" icone="pencil-outline" titulo="Continuar pedido" apoio={resumirPecas(pecas)} onPress={continuarPedido} />
        </Cartao>
      )}
      <GradePecas />
      <PertoDeVoce />
      <Entra ordem={4}>
        <Pressionavel
          testID="sos"
          onPress={() => router.push('/sos')}
          accessibilityLabel="SOS Mancha. Derramou agora? Veja o que fazer"
          style={{ backgroundColor: cores.fundoErro, borderRadius: raio.cartao, padding: espaco.g, flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: cores.erro, alignItems: 'center', justifyContent: 'center' }}>
            <Icone nome="water-alert" cor="fundoErro" tamanho={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Texto tipo="secao" cor="erro">Derramou agora?</Texto>
            <Texto tipo="apoio">SOS Mancha</Texto>
          </View>
          <Icone nome="arrow-right" cor="erro" />
        </Pressionavel>
      </Entra>
    </Tela>
  );
}
