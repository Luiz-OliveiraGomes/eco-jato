import { useState } from 'react';
import { View } from 'react-native';
import { nomeDoDia } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import { somar, type EstadoGanho, type Ganho } from '@/parceiros/dominio/ganhos';
import { nomeDoGanho } from '@/parceiros/dominio/nomes';
import { parceiros } from '@/parceiros/estado/mundo';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { curto } from '@/parceiros/ui/LinhaProfissional';
import { Segmentos } from '@/parceiros/ui/Segmentos';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, Botao, Divisor, Esqueleto, Icone, Pressionavel, Tela, Texto, Vazio, espaco, useCores, type Cores } from '@/ui';

const corDo: Record<EstadoGanho, keyof Cores> = { previsto: 'suave', a_receber: 'acao', retido: 'atencao', pago: 'certo' };

function Lancamento({ g, aoContestar }: { g: Ganho; aoContestar: () => Promise<void> }) {
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const linha = (nome: string, valor: string) => <View style={{ flexDirection: 'row' }}><Texto tipo="apoio" cor="suave" style={{ flex: 1 }}>{nome}</Texto><Texto tipo="apoioForte">{valor}</Texto></View>;
  return (
    <View>
      <Pressionavel testID={`ganho-${g.numero}`} onPress={() => setAberto(!aberto)} accessibilityState={{ expanded: aberto }} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
        <View style={{ flex: 1 }}>
          <Texto tipo="forte">{g.motivo ?? g.bairro}</Texto>
          <Texto tipo="apoio" cor="suave">{`${nomeDoDia(g.data, new Date())}. ${g.numero}`}</Texto>
          <Texto tipo="apoioForte" cor={corDo[g.estado]}>{nomeDoGanho[g.estado]}</Texto>
        </View>
        <Texto tipo="secao">{curto(g.repasse)}</Texto>
        <Icone nome={aberto ? 'chevron-up' : 'chevron-down'} cor="suave" />
      </Pressionavel>
      {aberto && (
        <View style={{ gap: 6, paddingBottom: espaco.m }}>
          {linha('Cliente paga', curto(g.bruto))}
          {g.comissao > 0 && linha('Comissão Eco Jato', `− ${curto(g.comissao)}`)}
          {linha('Você recebe', curto(g.repasse))}
          {g.custo > 0 && linha('Seus custos estimados', `− ${curto(g.custo)}`)}
          {linha('Sobra para você', curto(g.liquido))}
          {(g.estado === 'a_receber' || g.estado === 'pago') && g.id === g.pedidoId && <Botao testID="contestar" tipo="texto" titulo="O valor está errado" ocupado={ocupado} onPress={() => { setOcupado(true); void aoContestar().finally(() => setOcupado(false)); }} />}
          {g.estado === 'retido' && <Texto tipo="apoio" cor="atencao">A gestão está revisando. O valor fica guardado até a decisão.</Texto>}
        </View>
      )}
    </View>
  );
}

export default function Ganhos() {
  const cores = useCores();
  const { dados, erro, carregando, recarregar, id } = useMeuTrabalho();
  const [filtro, setFiltro] = useState<'todos' | 'previsto' | 'feito'>('todos');
  const [recado, setRecado] = useState<{ tom: 'certo' | 'erro'; texto: string } | null>(null);
  const g = dados?.ganhos ?? [];
  const receber = somar(g.filter((x) => x.estado === 'a_receber' || x.estado === 'retido'));
  const previsto = somar(g.filter((x) => x.estado === 'previsto'));
  const feito = somar(g.filter((x) => x.estado !== 'previsto'));
  const lista = g.filter((x) => filtro === 'todos' || (filtro === 'previsto') === (x.estado === 'previsto'));
  const contestar = async (pedidoId: string) => {
    try {
      await parceiros.parceiro.contestar(id, pedidoId, 'Valor do repasse diferente do combinado.');
      setRecado({ tom: 'certo', texto: 'A gestão vai revisar este valor com você.' });
    } catch (e) {
      setRecado({ tom: 'erro', texto: mensagemDe(e) });
    }
    recarregar();
  };
  return (
    <Tela
      aba titulo="Ganhos" direita={<SeloDemo curto />} atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}
      palco={dados && (
        <View style={{ paddingTop: espaco.p, gap: espaco.m }}>
          <View><Texto cor="palcoSuave">A receber</Texto><Texto testID="a-receber" tipo="titulo" cor="sobrePalco" style={{ fontSize: 44, lineHeight: 50 }}>{curto(receber.repasse)}</Texto></View>
          <View style={{ flexDirection: 'row', gap: espaco.gg }}>
            <View><Texto tipo="apoio" cor="palcoSuave">Previsto</Texto><Texto tipo="secao" cor="sobrePalco">{curto(previsto.repasse)}</Texto></View>
            <View><Texto tipo="apoio" cor="palcoSuave">Já feito</Texto><Texto tipo="secao" cor="sobrePalco">{curto(feito.repasse)}</Texto></View>
          </View>
        </View>
      )}>
      {recado && <Aviso tom={recado.tom} texto={recado.texto} />}
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {!dados && !erro && <><Esqueleto altura={110} /><Esqueleto altura={220} /></>}
      {feito.repasse > 0 && (
        <View style={{ gap: espaco.p }}>
          <Texto tipo="secao">O que sobrou de verdade</Texto>
          <View accessible={false} style={{ flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden', gap: 2 }}>
            <View style={{ flexGrow: Math.max(feito.liquido, 0), flexBasis: 0, backgroundColor: cores.acao }} />
            <View style={{ flexGrow: feito.custo, flexBasis: 0, backgroundColor: cores.atencao, opacity: 0.55 }} />
          </View>
          <Texto>{`${curto(feito.liquido)} seus, ${curto(feito.custo)} de custos.`}</Texto>
          <Texto tipo="apoio" cor="suave">{`Cerca de ${curto(Math.round(feito.porHora / 100) * 100)} por hora, com a estrada. Estimativa.`}</Texto>
        </View>
      )}
      {dados && <Segmentos itens={[{ valor: 'todos', nome: 'Todos' }, { valor: 'previsto', nome: 'Previstos' }, { valor: 'feito', nome: 'Realizados' }]} valor={filtro} aoMudar={setFiltro} />}
      {dados && !lista.length && <Vazio titulo="Nada por aqui" apoio="Os valores aparecem quando a visita é confirmada." />}
      <View>{lista.map((x, i) => <View key={x.id}>{i > 0 && <Divisor />}<Lancamento g={x} aoContestar={() => contestar(x.pedidoId)} /></View>)}</View>
      {lista.length > 0 && <Texto tipo="apoio" cor="atencao">Simulação. Nenhum pagamento acontece de verdade.</Texto>}
    </Tela>
  );
}
