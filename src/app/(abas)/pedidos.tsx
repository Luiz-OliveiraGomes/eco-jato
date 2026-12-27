import { router } from 'expo-router';
import { View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { encerrado, textoDaSituacao } from '@/dominio/situacao';
import type { Pedido } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { SeloDemo } from '@/recursos/SeloDemo';
import { continuarPedido } from '@/recursos/pedir';
import { Aviso, Cartao, DesenhoPeca, Divisor, Esqueleto, Icone, Linha, Pressionavel, Tela, Texto, Vazio, espaco } from '@/ui';

function Item({ pedido }: { pedido: Pedido }) {
  const quando = `${nomeDoDia(pedido.horario.data, new Date())}, ${textoDaJanela(pedido.horario)}`;
  const s = textoDaSituacao[pedido.situacao];
  return (
    <Pressionavel
      testID={`pedido-${pedido.numero}`}
      onPress={() => router.push(`/pedido/${pedido.id}`)}
      accessibilityLabel={`${s.titulo}. ${resumirPecas(pedido.pecas)}. ${quando}. Pedido ${pedido.numero}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
      <DesenhoPeca peca={pedido.pecas[0]} largura={64} />
      <View style={{ flex: 1 }}>
        <Texto tipo="forte" cor={encerrado(pedido.situacao) ? 'suave' : 'acao'}>{s.titulo}</Texto>
        <Texto>{resumirPecas(pedido.pecas)}</Texto>
        <Texto tipo="apoio" cor="suave">{quando}</Texto>
        <Texto tipo="apoio" cor="suave">{pedido.numero}</Texto>
      </View>
      <Icone nome="chevron-right" cor="suave" />
    </Pressionavel>
  );
}

export default function Pedidos() {
  const rascunho = useRascunho((s) => s.rascunho);
  const { dados, erro, carregando, recarregar } = useConsulta(servidor.cliente.pedidos);
  const grupos = dados && [
    { nome: 'Em andamento', itens: dados.filter((p) => !encerrado(p.situacao)) },
    { nome: 'Anteriores', itens: dados.filter((p) => encerrado(p.situacao)) },
  ];
  return (
    <Tela aba titulo="Pedidos" direita={<SeloDemo />} atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}>
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {rascunho.pecas.length > 0 && (
        <Cartao>
          <Linha icone="pencil-outline" titulo="Rascunho, ainda não enviado" apoio={resumirPecas(rascunho.pecas)} onPress={continuarPedido} />
        </Cartao>
      )}
      {!dados && !erro && <><Esqueleto altura={104} /><Esqueleto altura={104} /></>}
      {dados?.length === 0 && !rascunho.pecas.length && (
        <Vazio titulo="Nenhum pedido ainda" acao={{ titulo: 'Fazer um pedido', onPress: () => router.navigate('/') }}>
          <DesenhoPeca peca={{ tipo: 'sofa', opcoes: {} }} largura={140} />
        </Vazio>
      )}
      {grupos?.filter((g) => g.itens.length).map((g) => (
        <View key={g.nome} style={{ gap: espaco.p }}>
          <Texto tipo="secao">{g.nome}</Texto>
          <Cartao>
            {g.itens.map((p, i) => <View key={p.id}>{i > 0 && <Divisor />}<Item pedido={p} /></View>)}
          </Cartao>
        </View>
      ))}
    </Tela>
  );
}
