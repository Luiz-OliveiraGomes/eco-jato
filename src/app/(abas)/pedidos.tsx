import { router } from 'expo-router';
import { View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { encerrado, passosDoPedido } from '@/dominio/situacao';
import type { Pedido } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { useRascunho } from '@/estado/rascunho';
import { SeloDemo } from '@/recursos/SeloDemo';
import { continuarPedido } from '@/recursos/pedir';
import { useTextoDaSituacao } from '@/parceiros/estado/textos';
import { Aviso, Bilhete, Cartao, Costura, DesenhoPeca, Entra, Esqueleto, Icone, Linha, Pressionavel, Quadro, Tela, Texto, Vazio, espaco } from '@/ui';

function Item({ pedido }: { pedido: Pedido }) {
  const textos = useTextoDaSituacao();
  const quando = `${nomeDoDia(pedido.horario.data, new Date())}, ${textoDaJanela(pedido.horario)}`;
  const s = textos[pedido.situacao];
  const aberto = !encerrado(pedido.situacao);
  const parte = Math.max(0, passosDoPedido(pedido.situacao).findIndex((p) => p.estado === 'atual')) / 4;
  return (
    <Pressionavel
      testID={`pedido-${pedido.numero}`}
      onPress={() => router.push(`/pedido/${pedido.id}`)}
      accessibilityLabel={`${s.titulo}. ${resumirPecas(pedido.pecas)}. ${quando}. Pedido ${pedido.numero}`}
      >
      <Bilhete
        faixa={aberto ? s.titulo : undefined} faixaDireita={pedido.numero}
        canhoto={aberto ? <Costura parte={parte} nos={5} rotulo="Andamento do pedido" /> : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
          <Quadro peca={pedido.pecas[0]} lado={64} />
          <View style={{ flex: 1 }}>
            <Texto tipo="forte">{resumirPecas(pedido.pecas)}</Texto>
            <Texto tipo="apoio" cor="suave">{nomeDoDia(pedido.horario.data, new Date())}</Texto>
            {aberto && <Texto tipo="apoio" cor="suave">{textoDaJanela(pedido.horario)}</Texto>}
            {!aberto && <Texto tipo="apoio" cor="suave">{`${s.titulo}. ${pedido.numero}`}</Texto>}
          </View>
          <Icone nome="chevron-right" cor="suave" />
        </View>
      </Bilhete>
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
        <View key={g.nome} style={{ gap: espaco.m }}>
          <Texto tipo="secao">{g.nome}</Texto>
          {g.itens.map((p, i) => <Entra key={p.id} ordem={i}><Item pedido={p} /></Entra>)}
        </View>
      ))}
    </Tela>
  );
}
