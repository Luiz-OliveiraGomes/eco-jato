import { useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';
import { dataLocal, horaDe, nomeDoDia } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import { formatarReais } from '@/dominio/estimativa';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { nomeDoMeio, nomeDoPagamento } from '@/financeiro/nomes';
import { LinhaDeValor } from '@/recursos/LinhaDeValor';
import { Aviso, Botao, Cartao, Divisor, Esqueleto, Tela, Texto } from '@/ui';

/** Só o que interessa a quem pagou: total, situação, recibo e devolução. */
export default function Pagamento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados, erro, carregando, recarregar } = useConsulta(async () => ({ p: await servidor.cliente.pedido(id), g: await servidor.cliente.pagamento(id) }), id);
  if (!dados) return <Tela voltar titulo="Pagamento">{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={200} />}</Tela>;
  const { p, g } = dados;
  const { titulo, apoio } = nomeDoPagamento[g.estado];
  const pago = g.em && g.centavos !== null && (g.estado === 'recebida' || g.estado === 'devolvida');
  const quando = g.em && `${nomeDoDia(dataLocal(new Date(g.em)), new Date())}, ${horaDe(g.em)}`;
  const aberto = g.estado === 'aguardando' || g.estado === 'falhou' || g.estado === 'vencida';
  const recibo = () => void Share.share({ message: `Eco Jato. Recibo do pedido ${p.numero}: ${formatarReais(g.centavos!)}${g.meio ? `, ${nomeDoMeio[g.meio]}` : ''}. ${quando}.` }).catch(() => undefined);
  return (
    <Tela voltar titulo={titulo} apoio={apoio} atualizar={{ ocupado: carregando, onRefresh: recarregar }} rodape={pago ? <Botao testID="recibo" icone="share-variant-outline" titulo="Enviar recibo" onPress={recibo} /> : undefined}>
      <Cartao>
        <LinhaDeValor forte nome="Total" valor={g.centavos === null ? 'Sob consulta' : formatarReais(g.centavos)} cor="acao" />
        <Divisor />
        <LinhaDeValor nome="Pedido" valor={p.numero} />
        {pago && g.meio && <><Divisor /><LinhaDeValor nome="Forma" valor={nomeDoMeio[g.meio]} /></>}
        {pago && quando && <><Divisor /><LinhaDeValor nome="Pago em" valor={quando} /></>}
        {g.devolvido > 0 && <><Divisor /><LinhaDeValor nome="Devolvido" valor={formatarReais(g.devolvido)} apoio={g.devolvido < (g.centavos ?? 0) ? 'Parte do valor' : undefined} /></>}
      </Cartao>
      {(aberto || g.estado === 'depois') && (
        <Texto cor="suave">{g.meios.length ? `Você poderá pagar com ${g.meios.map((m) => nomeDoMeio[m]).join(', ')}.` : 'A Eco Jato combina a forma de pagamento com você.'}</Texto>
      )}
    </Tela>
  );
}
