import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { formatarCelular } from '@/dominio/area';
import { descreverPeca, nomeDoSinal, nomeDoTecido } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { formatarReais, lerReais, textoDoValor } from '@/dominio/estimativa';
import { valorDe } from '@/dominio/precos';
import { podeMudar } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { ContaDoValor, FecharValor, useFecharValor } from '@/recursos/FecharValor';
import { Miniaturas } from '@/recursos/Miniaturas';
import { textoComParceiro as textos } from '@/parceiros/dominio/nomes';
import { nomeDoAssunto } from '@/dominio/assuntos';
import { Aviso, Botao, Campo, Cartao, DesenhoPeca, Divisor, Esqueleto, Linha, Tela, Texto, Vazio, espaco } from '@/ui';

export default function PedidoNaGestao() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados, erro, carregando, recarregar } = useConsulta(async () => (await servidor.gestao.lista()).find((x) => x.pedido.id === id) ?? null, id);
  const p = dados?.pedido ?? null;
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [falha, setFalha] = useState<unknown>(null);
  const [valor, setValor] = useState('');
  const fechar = useFecharValor(p);
  if (!p) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : !carregando ? <Vazio titulo="Pedido não encontrado" apoio="Volte e atualize a lista." /> : <Esqueleto altura={240} />}</Tela>;

  const agir = async (nome: string, acao: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(nome);
    setFalha(null);
    try {
      await acao();
      setValor('');
    } catch (e) {
      setFalha(e);
    }
    setOcupado(null);
    recarregar();
  };
  const centavos = lerReais(valor);
  const analise = p.situacao === 'enviado' || p.situacao === 'em_analise';
  const daTabela = p.valor.tipo === 'definido' && p.valor.origem === 'tabela';
  const rede = dados?.rede ?? null;
  const d = p.divergencia;
  const diferente = d && p.pecas.find((x) => x.id === d.pecaId);
  const revisar = d?.estado === 'aguardando_gestao' && diferente;
  const pelaTabela = revisar ? valorDe(p.pecas.map((x) => (x.id === d.pecaId ? { ...x, opcoes: d.opcoes } : x))) : null;
  const campoValor = (rotulo: string) => (
    <Campo testID="valor-gestao" grande rotulo={rotulo} placeholder="0,00" keyboardType="decimal-pad" value={valor} onChangeText={(t) => setValor(t.replace(/[^\d.,]/g, ''))} maxLength={10} />
  );
  const cancelar = () =>
    Alert.alert('Cancelar este pedido?', 'O horário volta para a agenda.', [
      { text: 'Manter pedido', style: 'cancel' },
      { text: 'Cancelar pedido', style: 'destructive', onPress: () => void agir('cancelar', () => servidor.gestao.cancelar(id)) },
    ]);

  return (
    <Tela
      voltar
      titulo={textos[p.situacao].titulo}
      rodape={
        revisar ? (
          <>
            <Botao testID="propor" titulo={centavos ? `Propor novo total: ${formatarReais(centavos)}` : 'Propor novo total'} desligado={!centavos} ocupado={ocupado === 'propor'} onPress={() => centavos && void agir('propor', () => servidor.gestao.decidirDivergencia(id, { decisao: 'alterar', centavos }))} />
            <Botao testID="manter" tipo="contorno" titulo="Manter o combinado" ocupado={ocupado === 'manter'} onPress={() => void agir('manter', () => servidor.gestao.decidirDivergencia(id, { decisao: 'manter' }))} />
          </>
        ) : analise && daTabela && (!rede || rede.vez === 'gestao_confirmar') ? (
          <Botao testID="confirmar-visita" titulo="Confirmar visita" ocupado={ocupado === 'confirmar'} onPress={() => void agir('confirmar', () => servidor.gestao.confirmar(id))} />
        ) : analise && !daTabela ? (
          <Botao testID="enviar-valor" titulo={fechar.valor ? `Enviar ${formatarReais(fechar.valor.centavos)}` : 'Enviar valor'} desligado={!fechar.valor} ocupado={ocupado === 'valor'} onPress={() => fechar.valor && void agir('valor', () => servidor.gestao.enviarOrcamento(id, fechar.dados, fechar.feito.combo))} />
        ) : undefined
      }>
      {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
      {revisar && (
        <>
          <Aviso tom="atencao" texto={`Pedido: ${descreverPeca(diferente)}. No local: ${descreverPeca({ ...diferente, opcoes: d.opcoes })}.`} />
          {pelaTabela && pelaTabela.tipo === 'definido' && <Texto cor="suave">{`Pela tabela: ${formatarReais(pelaTabela.centavos)}`}</Texto>}
          {campoValor('Novo total, se mudar')}
        </>
      )}
      {rede?.parceiro && <Aviso icone="account-outline" texto={`Visita com ${rede.parceiro.nome}. A combinação com o parceiro é feita na página da empresa, no site.`} />}
      {analise && !daTabela && <FecharValor pecas={p.pecas} estado={fechar} />}
      {p.situacao === 'orcamento_enviado' && <Aviso texto="Esperando o cliente aceitar." />}
      {p.ajudas.filter((a) => !a.respondida).map((a) => (
        <Cartao key={a.id}>
          <View style={{ gap: espaco.p, paddingVertical: espaco.p }}>
            <Texto tipo="forte">{`Ajuda: ${nomeDoAssunto(a.assunto)}`}</Texto>
            <Texto tipo="apoio" cor="suave">{`Pedida em: ${textos[a.etapa].titulo}`}</Texto>
            {!!a.texto && <Texto>{a.texto}</Texto>}
            <Botao tipo="contorno" titulo="Marcar como respondida" ocupado={ocupado === a.id} onPress={() => void agir(a.id, () => servidor.gestao.responderAjuda(id, a.id))} />
          </View>
        </Cartao>
      ))}
      <Cartao>
        {p.pecas.map((x, i) => (
          <View key={x.id}>
            {i > 0 && <Divisor />}
            <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center', paddingVertical: espaco.m }}>
              <DesenhoPeca peca={x} largura={72} />
              <View style={{ flex: 1, gap: 2 }}>
                <Texto tipo="forte">{`${x.quantidade}× ${descreverPeca(x)}`}</Texto>
                {nomeDoTecido(x) && <Texto tipo="apoio" cor="suave">{nomeDoTecido(x)}</Texto>}
                {x.sinais.length > 0 && <Texto tipo="apoioForte" cor="atencao">{x.sinais.map((s) => nomeDoSinal[s]).join(', ')}{x.semFoto === 'pessoa' ? ', avaliar na visita' : ''}</Texto>}
                {!!x.descricao && x.tipo !== 'outro' && <Texto tipo="apoio">{x.descricao}</Texto>}
              </View>
            </View>
            {x.fotos.length > 0 && <View style={{ paddingBottom: espaco.m }}><Miniaturas fotos={x.fotos} nome={descreverPeca(x)} /></View>}
          </View>
        ))}
      </Cartao>
      <Cartao>
        <Linha icone="calendar-blank-outline" titulo={nomeDoDia(p.horario.data, new Date())} apoio={`Chegada ${textoDaJanela(p.horario)}`} />
        <Divisor />
        <Linha icone="map-marker-outline" titulo={`${p.endereco.rua}, ${p.endereco.numero}`} apoio={[p.endereco.complemento, p.endereco.bairro, p.endereco.cidade || 'Conferir se atendemos'].filter(Boolean).join(', ')} />
        <Divisor />
        <Linha icone="account-outline" titulo={p.contato.nome} apoio={formatarCelular(p.contato.celular)} />
        <Divisor />
        <Linha icone="cash" titulo={textoDoValor(p.valor)} apoio={p.numero} />
        {p.valor.tipo === 'definido' && <ContaDoValor valor={p.valor} />}
      </Cartao>
      {podeMudar(p.situacao, 'cancelado', 'gestao') && <Botao tipo="perigo" titulo="Cancelar pedido" ocupado={ocupado === 'cancelar'} onPress={cancelar} />}
    </Tela>
  );
}
