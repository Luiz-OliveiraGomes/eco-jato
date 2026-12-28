import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { nomeDoDia } from '@/dominio/agenda';
import { descreverPeca } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { textoDaSituacao } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { montarPeca } from '@/recursos/pedir';
import { Aviso, Botao, BotaoIcone, Campo, Cartao, DesenhoPeca, Divisor, Esqueleto, Linha, Tela, Texto, espaco, raio, useCorDaPeca } from '@/ui';

export default function MovelDaCasa() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cor = useCorDaPeca();
  const { dados, erro, recarregar } = useConsulta(async () => {
    const [moveis, pedidos] = [await servidor.cliente.moveis(), await servidor.cliente.pedidos()];
    return { movel: moveis.find((m) => m.id === id), historico: pedidos.filter((p) => p.pecas.some((x) => x.movelId === id)) };
  }, id);
  const [nome, setNome] = useState<string | null>(null);
  const [falha, setFalha] = useState<unknown>(null);
  const movel = dados?.movel;
  if (!movel)
    return (
      <Tela voltar>
        {erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : dados ? <Aviso texto="Esta peça não está mais na sua casa." /> : <Esqueleto altura={220} />}
      </Tela>
    );
  const salvar = async () => {
    try {
      await servidor.cliente.renomearMovel(id, nome?.trim() || movel.apelido);
      setNome(null);
      setFalha(null);
      recarregar();
    } catch (e) {
      setFalha(e);
    }
  };
  return (
    <Tela
      voltar
      direita={<BotaoIcone icone="pencil-outline" cor="sobrePalco" nome="Mudar o nome" onPress={() => setNome(movel.apelido)} />}
      titulo={movel.apelido}
      apoio={descreverPeca(movel)}
      palco={
        <View style={{ marginTop: espaco.m, width: '100%', maxWidth: 420, alignSelf: 'center', height: 176, borderRadius: raio.folha, backgroundColor: cor(movel.tipo).fundo, alignItems: 'center', justifyContent: 'center' }}>
          <DesenhoPeca peca={movel} largura={220} />
        </View>
      }
      rodape={<Botao testID="limpar-movel" titulo="Pedir limpeza" onPress={() => montarPeca(movel.tipo, { opcoes: movel.opcoes, movelId: movel.id })} />}>
      {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
      {nome !== null && (
        <View>
          <Campo rotulo="Como você chama?" value={nome} onChangeText={setNome} autoFocus maxLength={40} />
          <Botao tipo="contorno" titulo="Salvar nome" onPress={() => void salvar()} />
        </View>
      )}
      <View style={{ gap: espaco.p }}>
        <Texto tipo="secao">Histórico</Texto>
        <Cartao>
          {dados.historico.map((p, i) => (
            <View key={p.id}>
              {i > 0 && <Divisor />}
              <Linha icone="history" titulo={nomeDoDia(p.horario.data, new Date())} apoio={textoDaSituacao[p.situacao].titulo} onPress={() => router.push(p.situacao === 'concluido' ? `/pedido/${p.id}/relatorio` : `/pedido/${p.id}`)} />
            </View>
          ))}
        </Cartao>
      </View>
    </Tela>
  );
}
