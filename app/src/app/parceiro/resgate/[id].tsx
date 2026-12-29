import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Share, View } from 'react-native';
import { dataLocal, horaDe, nomeDoDia } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import { formatarReais } from '@/dominio/estimativa';
import { useConsulta } from '@/estado/consulta';
import { useParceiroAtual } from '@/estado/sessao';
import { nomeDoResgate } from '@/financeiro/nomes';
import type { EstadoResgate } from '@/financeiro/tipos';
import { trabalho } from '@/parceiros/estado/trabalho';
import { LinhaDeValor } from '@/recursos/LinhaDeValor';
import { Aviso, Botao, Cartao, Divisor, Esqueleto, Icone, Tela, type NomeIcone } from '@/ui';

const icones: Record<EstadoResgate, NomeIcone> = { processando: 'timer-sand', verificar: 'bank-outline', enviado: 'check-decagram', falhou: 'bank-remove' };

export default function AcompanharResgate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eu = useParceiroAtual();
  const { dados: r, erro, carregando, recarregar } = useConsulta(() => trabalho.resgate(eu, id), id);
  if (!r) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <Esqueleto altura={240} />}</Tela>;
  const { titulo, apoio } = nomeDoResgate[r.estado];
  const aberto = r.estado === 'processando' || r.estado === 'verificar';
  const quando = (iso: string) => `${nomeDoDia(dataLocal(new Date(iso)), new Date())}, ${horaDe(iso)}`;
  const comprovante = () =>
    void Share.share({ message: `Eco Jato. Pix enviado: ${formatarReais(r.recebe)} para ${r.destino.instituicao}, chave ${r.destino.chave}. ${quando(r.mudouEm)}. Protocolo ${r.protocolo}.` }).catch(() => undefined);
  return (
    <Tela
      voltar={() => router.dismissTo('/parceiro/ganhos' as Href)} titulo={titulo} apoio={apoio} atualizar={{ ocupado: carregando, onRefresh: recarregar }}
      palco={<View style={{ paddingTop: 12 }}><Icone nome={icones[r.estado]} cor="destaque" tamanho={56} /></View>}
      rodape={aberto
        ? <Botao testID="atualizar-resgate" titulo="Atualizar" ocupado={carregando} onPress={recarregar} />
        : r.estado === 'enviado' ? <Botao testID="comprovante" icone="share-variant-outline" titulo="Enviar comprovante" onPress={comprovante} />
          : <Botao titulo="Tentar outro resgate" onPress={() => router.replace('/parceiro/resgate' as Href)} />}>
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} />}
      {!!r.motivo && <Aviso tom="atencao" texto={r.motivo} />}
      <Cartao>
        <LinhaDeValor forte nome={r.estado === 'enviado' ? 'Você recebeu' : 'Você recebe'} valor={r.estado === 'falhou' ? formatarReais(0) : formatarReais(r.recebe)} cor="acao" />
        <Divisor />
        <LinhaDeValor nome="Valor pedido" valor={formatarReais(r.centavos)} />
        {r.tarifa > 0 && <><Divisor /><LinhaDeValor nome="Tarifa" valor={formatarReais(r.tarifa)} /></>}
        <Divisor />
        <LinhaDeValor nome="Destino" valor={r.destino.chave} apoio={`${r.destino.titular}, ${r.destino.instituicao}`} />
      </Cartao>
      <Cartao>
        <LinhaDeValor nome="Protocolo" valor={r.protocolo} />
        <Divisor />
        <LinhaDeValor nome="Pedido em" valor={quando(r.criadoEm)} />
        {!aberto && <><Divisor /><LinhaDeValor nome={r.estado === 'enviado' ? 'Enviado em' : 'Devolvido em'} valor={quando(r.mudouEm)} /></>}
      </Cartao>
    </Tela>
  );
}
