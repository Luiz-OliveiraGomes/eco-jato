import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { nomeDoDia, dataLocal, horaDe } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import { useValor } from '@/estado/dinheiro';
import { porQueEspera } from '@/financeiro/saldos';
import { somar, type EstadoGanho, type Ganho } from '@/parceiros/dominio/ganhos';
import { nomeDoGanho } from '@/parceiros/dominio/nomes';
import { doServidor } from '@/parceiros/dominio/regras';
import { useMeuTrabalho } from '@/parceiros/estado/parceiro';
import { Folha } from '@/parceiros/ui/Folha';
import { Segmentos } from '@/parceiros/ui/Segmentos';
import { LinhaDeValor } from '@/recursos/LinhaDeValor';
import { OlhoDosValores } from '@/recursos/OlhoDosValores';
import { Aviso, Botao, Cartao, Divisor, Esqueleto, Icone, Linha, Pressionavel, Tela, Texto, Vazio, espaco, useCores, type Cores } from '@/ui';

const corDo: Record<EstadoGanho, keyof Cores> = { previsto: 'suave', a_receber: 'acao', retido: 'atencao', disponivel: 'certo', pago: 'certo' };
const abrir = (rota: string) => router.push(rota as Href);
const quando = (iso: string) => `${nomeDoDia(dataLocal(new Date(iso)), new Date()).toLowerCase()}, ${horaDe(iso)}`;

/** Junta os valores presos pelo mesmo motivo. */
function motivosDe(ganhos: Ganho[]) {
  const grupos = new Map<string, { motivo: string; proxima: string; centavos: number; datas: string[] }>();
  for (const g of ganhos) {
    const e = porQueEspera(g);
    if (!e) continue;
    const x = grupos.get(e.motivo) ?? { ...e, centavos: 0, datas: [] };
    x.centavos += g.repasse;
    if (g.previstaPara) x.datas.push(g.previstaPara);
    grupos.set(e.motivo, x);
  }
  return [...grupos.values()];
}

export default function Ganhos() {
  const cores = useCores();
  const valor = useValor();
  const { dados, erro, carregando, recarregar, em, antigo } = useMeuTrabalho();
  const [filtro, setFiltro] = useState<'todos' | 'previsto' | 'feito'>('todos');
  const [porque, setPorque] = useState(false);
  const g = dados?.ganhos ?? [];
  const s = dados?.carteira.saldos;
  const feito = somar(g.filter((x) => x.feito));
  const lista = g.filter((x) => filtro === 'todos' || (filtro === 'feito') === x.feito);
  const emResgate = dados?.carteira.resgates.find((r) => r.estado === 'processando' || r.estado === 'verificar');
  const presos = motivosDe(g);
  const conta = dados?.carteira.conta, daRede = !!dados && doServidor(dados.eu);
  const impede = antigo ? 'Sem conexão para conferir o saldo' : !dados?.carteira.conta?.verificada ? 'Falta uma conta verificada para receber' : !s || s.disponivel <= 0 ? 'Nada disponível ainda' : undefined;
  return (
    <Tela
      aba titulo="Ganhos" atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}
      palco={s && (
        <View style={{ paddingTop: espaco.p }}>
          <Texto cor="palcoSuave">Disponível para resgate</Texto>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            <Texto testID="disponivel" tipo="titulo" cor="sobrePalco" adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: 44, lineHeight: 52, flexShrink: 1 }}>{valor(s.disponivel)}</Texto>
            <OlhoDosValores cor="palcoSuave" />
          </View>
          {antigo && em && <Texto tipo="apoio" cor="palcoSuave">{`Atualizado ${quando(em)}`}</Texto>}
        </View>
      )}>
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {!dados && !erro && <><Esqueleto altura={110} /><Esqueleto altura={220} /></>}
      {s && (
        <>
          <View style={{ gap: espaco.p }}>
            {daRede && !conta
              ? <Botao testID="cadastrar-pix" titulo="Cadastrar chave Pix" icone="bank-outline" desligado={antigo} porque="Sem conexão" onPress={() => abrir('/parceiro/receber')} />
              : <Botao testID="resgatar" titulo="Resgatar" icone="bank-transfer-out" desligado={!!impede} porque={impede} onPress={() => abrir('/parceiro/resgate')} />}
            <Botao testID="extrato" tipo="contorno" titulo="Ver extrato" onPress={() => abrir('/parceiro/extrato')} />
          </View>
          <Cartao>
            <LinhaDeValor nome="A receber" valor={valor(s.aReceber)} apoio="Pago, falta liberar" />
            <Divisor />
            <LinhaDeValor nome="Previsto" valor={valor(s.previsto)} apoio="Visitas marcadas ou ainda não pagas" />
            {s.emAnalise > 0 && <><Divisor /><LinhaDeValor nome="Em análise" valor={valor(s.emAnalise)} cor="atencao" /></>}
            {emResgate && <><Divisor /><Linha testID="em-resgate" titulo="Resgate pedido" apoio={valor(s.emResgate)} onPress={() => abrir(`/parceiro/resgate/${emResgate.id}`)} /></>}
            {daRede && conta && <><Divisor /><Linha testID="trocar-pix" titulo="Pix para receber" apoio={`${conta.instituicao}, ${conta.chave}`} onPress={() => abrir('/parceiro/receber')} /></>}
            {presos.length > 0 && <><Divisor /><Linha testID="por-que" titulo="Por que ainda não posso sacar?" onPress={() => setPorque(true)} /></>}
          </Cartao>
        </>
      )}
      {feito.repasse > 0 && (
        <View style={{ gap: espaco.p }}>
          <Texto tipo="secao">O que sobrou de verdade</Texto>
          <View accessible={false} style={{ flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden', gap: 2 }}>
            <View style={{ flexGrow: Math.max(feito.liquido, 0), flexBasis: 0, backgroundColor: cores.acao }} />
            <View style={{ flexGrow: feito.custo, flexBasis: 0, backgroundColor: cores.atencao, opacity: 0.55 }} />
          </View>
          <Texto>{`${valor(feito.liquido)} seus, ${valor(feito.custo)} de custos.`}</Texto>
          <Texto tipo="apoio" cor="suave">{`Cerca de ${valor(Math.round(feito.porHora / 100) * 100)} por hora, com a estrada. Estimativa.`}</Texto>
        </View>
      )}
      {dados && <Segmentos itens={[{ valor: 'todos', nome: 'Todos' }, { valor: 'previsto', nome: 'Por fazer' }, { valor: 'feito', nome: 'Feitos' }]} valor={filtro} aoMudar={setFiltro} />}
      {dados && !lista.length && <Vazio titulo="Nada por aqui" apoio="Os valores aparecem quando a visita é confirmada." />}
      <View>
        {lista.map((x, i) => (
          <View key={x.id}>
            {i > 0 && <Divisor />}
            <Pressionavel testID={`ganho-${x.numero}`} onPress={() => abrir(`/parceiro/ganho/${x.id}`)} accessibilityLabel={`${x.motivo ?? x.bairro}. ${valor(x.repasse)}. ${nomeDoGanho[x.estado]}`} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
              <View style={{ flex: 1 }}>
                <Texto tipo="forte">{x.motivo ?? x.bairro}</Texto>
                <Texto tipo="apoio" cor="suave">{`${nomeDoDia(x.data, new Date())}. ${x.numero}`}</Texto>
                <Texto tipo="apoioForte" cor={corDo[x.estado]}>{nomeDoGanho[x.estado]}</Texto>
              </View>
              <Texto tipo="secao">{valor(x.repasse)}</Texto>
              <Icone nome="chevron-right" cor="suave" />
            </Pressionavel>
          </View>
        ))}
      </View>
      <Folha aberta={porque} titulo="O que falta" aoFechar={() => setPorque(false)}>
        <View>
          {presos.map((x, i) => (
            <View key={x.motivo}>
              {i > 0 && <Divisor />}
              <LinhaDeValor forte nome={x.motivo} valor={valor(x.centavos)} apoio={`${x.proxima}${x.datas.length ? `. Previsto: ${nomeDoDia(x.datas.sort()[0], new Date()).toLowerCase()}` : ''}`} />
            </View>
          ))}
        </View>
        <Texto tipo="apoio" cor="suave">Acha que algo está errado? Abra o serviço na lista e toque em “O valor está errado”.</Texto>
      </Folha>
    </Tela>
  );
}
