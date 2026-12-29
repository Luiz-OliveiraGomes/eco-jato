import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { projetar } from '@/dominio/equipe';
import { encerrado } from '@/dominio/situacao';
import { useConsulta } from '@/estado/consulta';
import { useParceiroAtual } from '@/estado/sessao';
import { semValor } from '@/parceiros/dominio/ganhos';
import { useVisitas, visitasConfirmadas } from '@/parceiros/estado/mundo';
import { trabalho } from '@/parceiros/estado/trabalho';
import { Conta } from '@/parceiros/ui/Conta';
import { curto } from '@/parceiros/ui/textos';
import { ExecutarVisita } from '@/recursos/ExecutarVisita';
import { Aviso, Botao, Cartao, Esqueleto, Icone, Pressionavel, Tela, Texto, Vazio, espaco } from '@/ui';

export default function Visita() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eu = useParceiroAtual();
  const copia = useVisitas((s) => s.copia);
  const fila = useVisitas((s) => s.fila);
  const [conta, setConta] = useState(false);
  const { dados: s, erro, recarregar } = useConsulta(async () => {
    const servico = await trabalho.servico(eu, id);
    if (!useVisitas.getState().fila.length && (servico.atribuicao.vez === 'confirmado' || servico.atribuicao.vez === 'encerrado')) useVisitas.getState().guardarCopia('todas', await visitasConfirmadas());
    return servico;
  }, `${eu}${id}`);
  const naCopia = copia?.pedidos.find((p) => p.id === id);
  if (!s && !naCopia) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <><Esqueleto altura={120} /><Esqueleto altura={180} /></>}</Tela>;
  const desistir = () =>
    Alert.alert('Não vai poder ir?', 'O cliente é avisado agora e escolhe outra pessoa. Isso aparece para a gestão.', [
      { text: 'Vou à visita', style: 'cancel' },
      { text: 'Não posso ir', style: 'destructive', onPress: () => void trabalho.desistir(eu, id, 'Imprevisto').then(() => { router.dismissTo('/parceiro' as Href); }, recarregar) },
    ]);
  const parteDaConta = s && semValor(s.condicoes) ? <Texto cor="suave">O valor aparece aqui quando a Eco Jato definir.</Texto> : s && (
    <Cartao>
      <Pressionavel testID="conta-da-visita" onPress={() => setConta(!conta)} accessibilityState={{ expanded: conta }} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 56 }}>
        <Texto style={{ flex: 1 }}>Fica com você</Texto><Texto tipo="secao" cor="acao">{curto(s.condicoes.liquido)}</Texto><Icone nome={conta ? 'chevron-up' : 'chevron-down'} cor="suave" />
      </Pressionavel>
      {conta && <View style={{ paddingBottom: espaco.m }}><Conta c={s.condicoes} pct={s.condicoes.comissaoPct} /></View>}
    </Cartao>
  );
  if (s && (s.atribuicao.vez === 'gestao_confirmar' || s.atribuicao.vez === 'cliente_aprovar')) {
    return (
      <Tela voltar titulo="Falta confirmar" apoio={s.atribuicao.vez === 'cliente_aprovar' ? 'O cliente está vendo seu perfil.' : 'A Eco Jato está conferindo.'} atualizar={{ ocupado: false, onRefresh: recarregar }}>
        <Vazio titulo={`${nomeDoDia(s.pedido.horario.data, new Date())}, ${textoDaJanela(s.pedido.horario)}`} apoio={`${resumirPecas(s.pedido.pecas)}, ${s.pedido.endereco.bairro}. O horário já está guardado para você.`}><Icone nome="timer-sand" cor="acao" tamanho={52} /></Vazio>
        {parteDaConta}
        <Botao tipo="perigo" titulo="Não posso ir" onPress={desistir} />
      </Tela>
    );
  }
  const p = naCopia ?? s!.pedido;
  if (encerrado(p.situacao)) {
    return (
      <Tela voltar titulo={p.situacao === 'concluido' ? 'Serviço pronto' : 'Visita não realizada'} apoio={`${nomeDoDia(p.horario.data, new Date())}. ${p.numero}`}>
        <Vazio titulo={p.situacao === 'concluido' ? 'Relatório entregue' : 'A gestão combina outra data'} apoio={p.situacao === 'concluido' ? 'O cliente já pode ver e avaliar.' : 'A taxa de ida entra nos ganhos.'} acao={{ titulo: 'Ver nos ganhos', onPress: () => { router.dismissTo('/parceiro/ganhos'); } }}>
          <Icone nome={p.situacao === 'concluido' ? 'check-decagram' : 'calendar-remove-outline'} cor="acao" tamanho={56} />
        </Vazio>
        {p.situacao === 'concluido' && parteDaConta}
      </Tela>
    );
  }
  // Inclui o que ainda não foi enviado: quem já saiu não vê mais "Não posso ir".
  const antesDeSair = projetar([p], fila)[0].situacao === 'confirmado';
  if (!naCopia) return <Tela voltar><Esqueleto altura={180} /></Tela>;
  return (
    <ExecutarVisita
      id={id} papel="parceiro" usarLoja={useVisitas} buscar={visitasConfirmadas}
      extra={<>{parteDaConta}{antesDeSair && <Texto cor="suave">{`${nomeDoDia(p.horario.data, new Date())}, chegada ${textoDaJanela(p.horario)}.`}</Texto>}</>}
      fim={antesDeSair && <Botao testID="desistir" tipo="perigo" titulo="Não posso ir" onPress={desistir} />}
    />
  );
}
