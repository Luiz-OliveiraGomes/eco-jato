import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { textoDoPrazo } from '@/parceiros/dominio/nomes';
import { descreverPeca, nomeDoSinal, nomeDoTecido } from '@/dominio/catalogo';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { useParceiroAtual } from '@/estado/sessao';
import { acharBairro, bairroPadrao, custos, textoKm } from '@/parceiros/dominio/regras';
import { semValor } from '@/parceiros/dominio/ganhos';
import { trabalho } from '@/parceiros/estado/trabalho';
import { Combinados, Conta } from '@/parceiros/ui/Conta';
import { Folha } from '@/parceiros/ui/Folha';
import { curto } from '@/parceiros/ui/textos';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Miniaturas } from '@/recursos/Miniaturas';
import { Aviso, Botao, Esqueleto, Icone, Pressionavel, Quadro, Tela, Texto, Vazio, espaco, raio } from '@/ui';

const motivos = ['Já tenho compromisso', 'Fica longe', 'O valor não compensa', 'Não faço esta peça', 'Outro motivo'];

export default function Convite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eu = useParceiroAtual();
  const { dados, erro, recarregar } = useConsulta(async () => {
    const { eu: pessoa, convites, servicos } = await trabalho.inicio(eu);
    return { pessoa, visto: convites.find((c) => c.pedido.id === id) ?? null, servico: servicos.find((s) => s.pedido.id === id) ?? null };
  }, `${eu}${id}`);
  const [ocupado, setOcupado] = useState<'aceitar' | 'recusar' | null>(null);
  const [feito, setFeito] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const [recusando, setRecusando] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 20_000); return () => clearInterval(t); }, []);

  if (!dados) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <><Esqueleto altura={120} /><Esqueleto altura={220} /></>}</Tela>;
  if (!dados.visto) {
    const s = dados.servico;
    return (
      <Tela voltar>
        <Vazio
          titulo={s ? 'Você aceitou' : 'Convite encerrado'} apoio={s ? (s.atribuicao.vez === 'confirmado' ? 'A visita está confirmada.' : 'O endereço aparece quando a visita for confirmada.') : 'Respondido, vencido ou retirado.'}
          acao={{ titulo: s ? 'Abrir visita' : 'Voltar', onPress: () => (s ? router.replace(`/parceiro/visita/${id}` as Href) : router.dismissTo('/parceiro' as Href)) }}>
          <Icone nome={s ? 'check-circle-outline' : 'email-off-outline'} cor="acao" tamanho={52} />
        </Vazio>
      </Tela>
    );
  }
  const { convite: c, pedido: p, conflito } = dados.visto;
  const k = c.condicoes;
  const onde = acharBairro(p.endereco.bairro, p.endereco.cidade) ?? bairroPadrao;
  const min = Math.ceil((new Date(c.venceEm).getTime() - agora) / 60_000);
  const mudanca = c.tipo === 'remarcacao', aDefinir = semValor(k);

  const responder = async (qual: 'aceitar' | 'recusar', motivo = '') => {
    if (ocupado) return;
    setOcupado(qual);
    setFalha(null);
    setRecusando(false);
    try {
      if (qual === 'aceitar') {
        await trabalho.aceitar(eu, id, c.id);
        setFeito(true);
        await new Promise((r) => setTimeout(r, 500));
        recarregar();
      } else {
        await trabalho.recusar(eu, id, c.id, motivo);
        router.dismissTo('/parceiro' as Href);
      }
    } catch (e) {
      setFalha(e);
      if (e instanceof ErroApp && (e.codigo === 'CONVITE_ENCERRADO' || e.codigo === 'HORARIO_OCUPADO')) recarregar();
    }
    setOcupado(null);
  };

  return (
    <Tela
      voltar
      direita={<Texto tipo="apoioForte" cor="palcoSuave" accessibilityLiveRegion="polite">{textoDoPrazo(c.venceEm, new Date(agora))}</Texto>}
      palco={
        <View style={{ gap: espaco.mini }}>
          <Texto cor="palcoSuave">{aDefinir ? 'Peça fora da tabela' : mudanca ? 'Novo horário. Você continua com' : 'Você fica com'}</Texto>
          <Texto testID="liquido" cor="sobrePalco" tipo="titulo" style={aDefinir ? undefined : { fontSize: 48, lineHeight: 54 }}>{aDefinir ? 'Valor a definir' : curto(k.liquido)}</Texto>
          <Texto cor="palcoSuave">{aDefinir ? 'Diga se pode ir. A Eco Jato define o preço e o cliente aprova.' : `Cerca de ${curto(Math.round(k.porHora / 100) * 100)} por hora, com a estrada`}</Texto>
        </View>
      }
      rodape={
        <>
          {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
          <View style={{ flexDirection: 'row', gap: espaco.m }}>
            <View style={{ flex: 1 }}><Botao testID="recusar" tipo="contorno" titulo="Recusar" ocupado={ocupado === 'recusar'} onPress={() => setRecusando(true)} /></View>
            <View style={{ flex: 1.6 }}><Botao testID="aceitar" titulo="Aceitar" ocupado={ocupado === 'aceitar'} feito={feito} desligado={conflito || min <= 0} porque={conflito ? 'Bate com outra visita' : 'O prazo acabou'} onPress={() => void responder('aceitar')} /></View>
          </View>
        </>
      }>
      {conflito && <Aviso tom="atencao" icone="calendar-alert" texto="Você já tem visita perto desse horário. Aceitar deixaria alguém esperando." />}
      <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center' }}>
        <Icone nome="calendar-blank-outline" cor="acao" />
        <View style={{ flex: 1 }}>
          <Texto tipo="forte">{`${nomeDoDia(c.horario.data, new Date())}, chegada ${textoDaJanela(c.horario)}`}</Texto>
          <Texto tipo="apoio" cor="suave">{mudanca ? `Hoje está marcado: ${nomeDoDia(p.horario.data, new Date()).toLowerCase()}, ${textoDaJanela(p.horario)}` : `Cerca de ${k.servicoMin} min de serviço e ${k.estradaMin} de estrada`}</Texto>
        </View>
      </View>
      {p.pecas.map((x) => (
        <View key={x.id} style={{ gap: espaco.p }}>
          <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center' }}>
            <Quadro peca={x} lado={64} />
            <View style={{ flex: 1 }}>
              <Texto tipo="forte">{`${x.quantidade}× ${descreverPeca(x)}`}</Texto>
              {nomeDoTecido(x) && <Texto tipo="apoio" cor="suave">{nomeDoTecido(x)}</Texto>}
              {x.sinais.length > 0 && <Texto tipo="apoioForte" cor="atencao">{x.sinais.map((s) => nomeDoSinal[s]).join(', ')}</Texto>}
              {!!x.descricao && <Texto tipo="apoio">{x.descricao}</Texto>}
            </View>
          </View>
          {x.fotos.length > 0 ? <Miniaturas fotos={x.fotos} nome={descreverPeca(x)} tamanho={84} /> : <Texto tipo="apoio" cor="suave">Cliente não mandou foto.</Texto>}
        </View>
      ))}
      <View style={{ gap: espaco.p }}>
        <View style={{ height: 170, borderRadius: raio.cartao, overflow: 'hidden' }}>
          <Mapa parado foco={{ chave: id, x: (onde.x + dados.pessoa.x) / 2, y: (onde.y + dados.pessoa.y) / 2, km: Math.max(2, k.km * 0.7) }} onde={onde} pontos={[{ id: 'eu', x: dados.pessoa.x, y: dados.pessoa.y, icone: 'account-hard-hat', nome: 'Seu ponto de partida' }]} />
        </View>
        <Texto>{`${p.endereco.bairro}, a ${textoKm(k.km)} de você`}</Texto>
        <Texto tipo="apoio" cor="suave">Rua e nome aparecem depois da confirmação.</Texto>
      </View>
      {aDefinir ? <Texto>{`Do preço cheio, ${100 - k.comissaoPct}% ficam com você.`}</Texto> : (
        <>
          <Texto tipo="secao">A conta inteira</Texto>
          <Conta c={k} pct={k.comissaoPct} />
          <Texto tipo="apoio" cor="suave">Deslocamento e produto são estimativas.</Texto>
        </>
      )}
      <Combinados visita={custos.visitaPerdida} />
      <Folha aberta={recusando} titulo="Por que não?" aoFechar={() => setRecusando(false)}>
        <Texto cor="suave">Recusar não tira você da busca. Só a gestão vê o motivo.</Texto>
        <View>
          {motivos.map((m) => (
            <Pressionavel key={m} testID={`motivo-${m}`} vibrar onPress={() => void responder('recusar', m)} style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center' }}>
              <Texto tipo="forte" style={{ flex: 1 }}>{m}</Texto><Icone nome="chevron-right" cor="suave" />
            </Pressionavel>
          ))}
        </View>
      </Folha>
    </Tela>
  );
}
