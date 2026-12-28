import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { mensagemDe } from '@/dominio/erro';
import { textoDaSituacao } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { assuntos, nomeDoAssunto } from '@/recursos/assuntos';
import { Aviso, Botao, Campo, Cartao, Divisor, Escolha, Esqueleto, Linha, Tela, Texto, espaco } from '@/ui';

export default function Ajuda() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados: p, erro, recarregar } = useConsulta(() => servidor.cliente.pedido(id), id);
  const [assunto, setAssunto] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const [enviado, setEnviado] = useState(false);

  const enviar = async () => {
    if (!p || !assunto || ocupado) return;
    setOcupado(true);
    setFalha(null);
    try {
      await servidor.cliente.pedirAjuda({ pedidoId: id, etapa: p.situacao, assunto, texto: texto.trim() });
      setEnviado(true);
      setAssunto(null);
      setTexto('');
      recarregar();
    } catch (e) {
      setFalha(e);
    }
    setOcupado(false);
  };
  return (
    <Tela voltar titulo="Como ajudamos?" rodape={<Botao testID="enviar-ajuda" titulo="Pedir ajuda" desligado={!assunto} ocupado={ocupado} onPress={() => void enviar()} />}>
      {p ? (
        <Texto cor="suave">{`${p.numero}, ${textoDaSituacao[p.situacao].titulo.toLowerCase()}. Já vai junto.`}</Texto>
      ) : erro ? (
        <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />
      ) : (
        <Esqueleto altura={24} />
      )}
      {enviado && <Aviso tom="certo" texto="Recebido. A resposta aparece no pedido." />}
      {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
      <Escolha titulo="Sobre o quê?" itens={assuntos} marcados={assunto ? [assunto] : []} aoMudar={setAssunto} />
      <Campo rotulo="Quer contar mais?" placeholder="Opcional" multiline value={texto} onChangeText={setTexto} maxLength={500} />
      {!!p?.ajudas.length && (
        <View style={{ gap: espaco.p }}>
          <Texto tipo="secao">Pedidos de ajuda</Texto>
          <Cartao>
            {p.ajudas.map((a, i) => (
              <View key={a.id}>
                {i > 0 && <Divisor />}
                <Linha icone={a.respondida ? 'check-circle-outline' : 'clock-outline'} titulo={nomeDoAssunto(a.assunto)} apoio={a.respondida ? 'Respondida' : 'Aguardando resposta'} />
              </View>
            ))}
          </Cartao>
        </View>
      )}
    </Tela>
  );
}
