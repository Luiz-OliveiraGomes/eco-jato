import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { horaCurta, nomeDoDia } from '@/dominio/agenda';
import { descreverPeca } from '@/dominio/catalogo';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import { formatarReais, textoDoValor } from '@/dominio/estimativa';
import { passosDoPedido, podeMudar, podeRemarcar } from '@/dominio/situacao';
import type { Pedido } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { useSessao } from '@/estado/sessao';
import { ParceiroNoPedido } from '@/parceiros/ui/NoCliente';
import { Animacao } from '@/recursos/Animacao';
import { FolhaDeEntrada } from '@/recursos/Entrada';
import { Miniaturas } from '@/recursos/Miniaturas';
import { textoComParceiro as textos } from '@/parceiros/dominio/nomes';
import { Aviso, Bilhete, Botao, Cartao, Costura, Divisor, Esqueleto, Linha, Quadro, Tela, Texto, Vazio, espaco, raio, useCores } from '@/ui';

export default function DetalheDoPedido() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cores = useCores();
  const { dados: p, erro, carregando, recarregar } = useConsulta(() => servidor.cliente.pedido(id), id);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [falha, setFalha] = useState<unknown>(null);
  const temConta = useSessao((s) => !!s.conta);
  const [entrando, setEntrando] = useState(false);

  const agir = async (nome: string, acao: () => Promise<Pedido>) => {
    if (ocupado) return;
    setOcupado(nome);
    setFalha(null);
    try {
      await acao();
    } catch (e) {
      setFalha(e);
    }
    setOcupado(null);
    recarregar();
  };
  const cancelar = () =>
    Alert.alert('Cancelar o pedido?', 'O horário será liberado para outra pessoa.', [
      { text: 'Manter pedido', style: 'cancel' },
      { text: 'Cancelar pedido', style: 'destructive', onPress: () => void agir('cancelar', () => servidor.cliente.cancelar(id)) },
    ]);

  if (!p) {
    // Link de outra conta ou sem conta: nada do pedido aparece.
    const naoEhSeu = erro instanceof ErroApp && erro.codigo === 'NAO_ENCONTRADO';
    return (
      <Tela voltar>
        {naoEhSeu ? (
          <Vazio
            titulo={temConta ? 'Este pedido não está na sua conta' : 'Entre para ver este pedido'}
            acao={temConta ? { titulo: 'Ver meus pedidos', onPress: () => router.replace('/pedidos') } : { titulo: 'Entrar', onPress: () => setEntrando(true) }}
          />
        ) : erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <><Esqueleto altura={90} /><Esqueleto altura={180} /></>}
        <FolhaDeEntrada aberta={entrando} aoFechar={() => setEntrando(false)} />
      </Tela>
    );
  }

  const texto = textos[p.situacao];
  const passos = passosDoPedido(p.situacao);
  const atual = passos.findIndex((x) => x.estado === 'atual');
  const parte = p.situacao === 'concluido' ? 1 : Math.max(0, atual) / 4;
  const parado = p.situacao === 'cancelado' || p.situacao === 'nao_realizado';
  const d = p.divergencia;
  const diferente = d && p.pecas.find((x) => x.id === d.pecaId);

  return (
    <Tela
      voltar
      titulo={texto.titulo}
      apoio={texto.apoio}
      palco={
        <View style={{ gap: espaco.g, paddingTop: espaco.m }}>
          {!parado && <Costura noPalco parte={parte} nos={5} rotulo={`Etapa ${p.situacao === 'concluido' ? 5 : Math.max(0, atual) + 1} de 5: ${p.situacao === 'concluido' ? 'Pronto' : passos[Math.max(0, atual)].nome}`} />}
          {p.situacao === 'em_andamento' && (
            <View style={{ backgroundColor: cores.superficie, borderRadius: raio.folha, paddingVertical: espaco.p }}><Animacao nome="limpando" largura={250} descricao="Limpeza em andamento" /></View>
          )}
        </View>
      }
      atualizar={{ ocupado: carregando && !ocupado, onRefresh: recarregar }}
      rodape={
        p.situacao === 'orcamento_enviado' ? (
          <Botao testID="aceitar" titulo={`Aceitar ${textoDoValor(p.valor)}`} ocupado={ocupado === 'aceitar'} onPress={() => void agir('aceitar', () => servidor.cliente.aceitarOrcamento(id))} />
        ) : p.situacao === 'concluido' ? (
          <Botao testID="relatorio" icone="file-document-outline" titulo="Ver relatório" onPress={() => router.push(`/pedido/${id}/relatorio`)} />
        ) : undefined
      }>
      {!!(falha ?? erro) && <Aviso tom="erro" texto={mensagemDe(falha ?? erro)} />}

      {d?.estado === 'aguardando_gestao' && <Aviso tom="atencao" texto="Uma peça é diferente do pedido. Estamos revisando; nada muda sem você." />}
      {d?.estado === 'aguardando_cliente' && diferente && d.centavos !== null && (
        <Cartao>
          <View style={{ gap: espaco.m, paddingVertical: espaco.m }}>
            <Texto tipo="secao">A peça é diferente</Texto>
            <Texto>{`No pedido: ${descreverPeca(diferente)}.\nNo local: ${descreverPeca({ ...diferente, opcoes: d.opcoes })}.`}</Texto>
            <Texto tipo="forte">{`Novo total: ${formatarReais(d.centavos)}`}</Texto>
            <Botao testID="aceitar-diferenca" titulo="Aceitar novo valor" ocupado={ocupado === 'sim'} onPress={() => void agir('sim', () => servidor.cliente.responderDivergencia(id, true))} />
            <Botao tipo="contorno" titulo="Manter o combinado" ocupado={ocupado === 'nao'} onPress={() => void agir('nao', () => servidor.cliente.responderDivergencia(id, false))} />
          </View>
        </Cartao>
      )}

      <ParceiroNoPedido pedido={p} aoMudar={recarregar} />
      <Bilhete
        faixa={nomeDoDia(p.horario.data, new Date())} faixaDireita={p.numero}
        canhoto={
          <View>
            <Texto tipo="secao">{textoDoValor(p.valor)}</Texto>
          </View>
        }>
        <View style={{ flexDirection: 'row', gap: espaco.g, flexWrap: 'wrap' }}>
          <View style={{ flexGrow: 1 }}>
            <Texto tipo="apoio" cor="suave">Chegada entre</Texto>
            <Texto tipo="titulo">{`${horaCurta(p.horario.inicio)} e ${horaCurta(p.horario.fim)}`}</Texto>
          </View>
          <View style={{ flexShrink: 1 }}>
            <Texto tipo="apoio" cor="suave">{[p.endereco.bairro, p.endereco.cidade].filter(Boolean).join(', ')}</Texto>
            <Texto tipo="forte">{`${p.endereco.rua}, ${p.endereco.numero}`}</Texto>
          </View>
        </View>
        {p.pecas.map((x) => (
          <View key={x.id} style={{ gap: espaco.p }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
              <Quadro peca={x} lado={56} />
              <Texto style={{ flex: 1 }}>{descreverPeca(x)}</Texto>
              <Texto tipo="forte">{`${x.quantidade}×`}</Texto>
            </View>
            {x.fotos.length > 0 && <Miniaturas fotos={x.fotos} nome={descreverPeca(x)} tamanho={64} />}
          </View>
        ))}
      </Bilhete>

      <Cartao>
        {podeRemarcar(p.situacao) && (
          <><Linha testID="remarcar" icone="calendar-sync-outline" titulo="Mudar horário" onPress={() => router.push(`/pedido/${id}/remarcar`)} /><Divisor /></>
        )}
        {!parado && p.valor.tipo === 'definido' && <><Linha testID="pagamento" icone="credit-card-outline" titulo="Pagamento" apoio={formatarReais(p.valor.centavos)} onPress={() => router.push(`/pedido/${id}/pagamento`)} /><Divisor /></>}
        <Linha testID="ajuda" icone="lifebuoy" titulo="Ajuda com este pedido" apoio={p.ajudas.length ? (p.ajudas.some((a) => !a.respondida) ? 'Aguardando resposta' : 'Respondida') : undefined} onPress={() => router.push(`/pedido/${id}/ajuda`)} />
      </Cartao>
      {podeMudar(p.situacao, 'cancelado', 'cliente') && <Botao testID="cancelar" tipo="perigo" titulo="Cancelar pedido" ocupado={ocupado === 'cancelar'} onPress={cancelar} />}
    </Tela>
  );
}
