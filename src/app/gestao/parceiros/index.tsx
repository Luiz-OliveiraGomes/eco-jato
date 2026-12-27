import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { encerrado } from '@/dominio/situacao';
import type { Pedido } from '@/dominio/tipos';
import { ganhosDe, somar } from '@/parceiros/dominio/ganhos';
import { nomeDaSituacao, nomeDaVez, textoComParceiro } from '@/parceiros/dominio/nomes';
import { coberturaPorBairro, porcento, simularComissao, type Pendencia } from '@/parceiros/dominio/painel';
import { acharBairro, bairroPadrao, notaDe, recebeConvites, textoDaNota } from '@/parceiros/dominio/regras';
import type { Parceiro, Rede } from '@/parceiros/dominio/tipos';
import { usePainel } from '@/parceiros/estado/gestao';
import { parceiros } from '@/parceiros/estado/mundo';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { curto } from '@/parceiros/ui/LinhaProfissional';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Segmentos } from '@/parceiros/ui/Segmentos';
import { Monograma } from '@/parceiros/ui/Monograma';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, Botao, Divisor, Esqueleto, Icone, Pressionavel, Tela, Texto, Vazio, espaco, raio, useCorDaPeca, useCores } from '@/ui';

type Parte = 'resolver' | 'mapa' | 'pessoas' | 'dinheiro';
type Dados = { rede: Rede; pedidos: Pedido[] };
const abrir = (rota: string) => router.push(rota as Href);

function Item({ titulo, apoio, detalhe, cor, onPress, esquerda, direita, testID }: { titulo: string; apoio: string; detalhe?: string; cor?: 'atencao' | 'acao' | 'suave'; onPress: () => void; esquerda?: React.ReactNode; direita?: React.ReactNode; testID?: string }) {
  return (
    <Pressionavel testID={testID} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
      {esquerda}
      <View style={{ flex: 1 }}>
        <Texto tipo="forte">{titulo}</Texto>
        <Texto tipo="apoio" cor="suave">{apoio}</Texto>
        {!!detalhe && <Texto tipo="apoioForte" cor={cor}>{detalhe}</Texto>}
      </View>
      {direita ?? <Icone nome="chevron-right" cor="suave" />}
    </Pressionavel>
  );
}

function Resolver({ pendentes, dados }: { pendentes: Pendencia[]; dados: Dados }) {
  const andando = dados.pedidos.filter((p) => !encerrado(p.situacao) && !pendentes.some((x) => x.rota.endsWith(p.id))).sort((a, b) => a.horario.data.localeCompare(b.horario.data));
  const nome = (p: Pedido) => {
    const a = dados.rede.atribuicoes[p.id];
    const id = a.parceiroId ?? a.convites.find((c) => c.estado === 'aberto')?.parceiroId;
    return dados.rede.parceiros.find((q) => q.id === id)?.nome;
  };
  return (
    <>
      {!pendentes.length && <Vazio titulo="Tudo em dia" apoio="Nada esperando por você." />}
      <View>{pendentes.map((x, i) => <View key={x.id}>{i > 0 && <Divisor />}<Item testID={`resolver-${x.id}`} titulo={x.titulo} apoio={x.apoio} onPress={() => abrir(x.rota)} esquerda={<View style={{ width: 10, height: 10, borderRadius: 5, opacity: x.peso < 2 ? 1 : 0.35 }}><Bolinha /></View>} /></View>)}</View>
      {andando.length > 0 && (
        <View>
          <Texto tipo="secao">Em andamento</Texto>
          {andando.map((p, i) => {
            const vez = dados.rede.atribuicoes[p.id].vez;
            return <View key={p.id}>{i > 0 && <Divisor />}<Item testID={`servico-${p.numero}`} titulo={`${nome(p) ?? 'Sem prestador'}, ${p.endereco.bairro}`} apoio={`${nomeDoDia(p.horario.data, new Date())}, ${textoDaJanela(p.horario)}. ${resumirPecas(p.pecas)}`} detalhe={vez === 'confirmado' ? textoComParceiro[p.situacao].titulo : nomeDaVez[vez]} cor="acao" onPress={() => abrir(`/gestao/parceiros/servico/${p.id}`)} /></View>;
          })}
        </View>
      )}
    </>
  );
}
function Bolinha() {
  const cores = useCores();
  return <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: cores.atencao }} />;
}

function Cobertura({ dados }: { dados: Dados }) {
  const [todos, setTodos] = useState(false);
  const ativos = dados.rede.parceiros.filter(recebeConvites);
  const lista = coberturaPorBairro(dados.rede.parceiros);
  const fracos = lista.filter((b) => b.quantos < 3);
  const pontos = dados.pedidos.filter((p) => dados.rede.atribuicoes[p.id].vez === 'gestao_distribuir').map((p) => {
    const b = acharBairro(p.endereco.bairro, p.endereco.cidade) ?? bairroPadrao;
    return { id: p.id, x: b.x, y: b.y, icone: 'alert' as const, nome: `Pedido sem prestador em ${b.nome}`, urgente: true };
  });
  return (
    <>
      <View style={{ height: 420, borderRadius: raio.cartao, overflow: 'hidden' }}>
        <Mapa foco={{ chave: 'cobertura', x: bairroPadrao.x, y: bairroPadrao.y, km: 10 }} areas={ativos.map((p) => ({ id: p.id, x: p.x, y: p.y, km: p.alcanceKm }))} areaForte={false} pontos={pontos} aoTocarPonto={(id) => abrir(`/gestao/parceiros/servico/${id}`)} />
      </View>
      <Texto tipo="apoio" cor="suave">{`${ativos.length} pessoas ativas. Quanto mais forte a cor, mais gente atende.`}</Texto>
      <View>
        <Texto tipo="secao">Onde falta gente</Texto>
        {!fracos.length && <Texto cor="suave">Todos os bairros têm três pessoas ou mais.</Texto>}
        {(todos ? lista : fracos.slice(0, 6)).map((b, i) => (
          <View key={`${b.nome}${b.cidade}`}>
            {i > 0 && <Divisor />}
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
              <View style={{ flex: 1 }}><Texto tipo="forte">{b.nome}</Texto>{b.cidade !== 'Natal' && <Texto tipo="apoio" cor="suave">{b.cidade}</Texto>}</View>
              <Texto tipo="apoioForte" cor={b.quantos ? 'suave' : 'atencao'}>{b.quantos ? `${b.quantos} ${b.quantos === 1 ? 'pessoa' : 'pessoas'}` : 'Ninguém'}</Texto>
            </View>
          </View>
        ))}
        <Botao tipo="texto" titulo={todos ? 'Mostrar menos' : 'Todos os bairros'} onPress={() => setTodos(!todos)} />
      </View>
    </>
  );
}

type Ordem = 'nota' | 'aceite' | 'horario' | 'servicos';
const ordens: Ordem[] = ['nota', 'aceite', 'horario', 'servicos'];
const medidas: Record<Ordem, string> = { nota: 'Nota', aceite: 'Convites aceitos', horario: 'Pontualidade', servicos: 'Serviços feitos' };
function Aba({ nome, marcada, onPress }: { nome: string; marcada: boolean; onPress: () => void }) {
  const cores = useCores();
  return (
    <Pressionavel vibrar onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: marcada }} style={{ minHeight: 48, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: marcada ? cores.acao : 'transparent' }}>
      <Texto tipo="apoioForte" cor={marcada ? 'acao' : 'suave'}>{nome}</Texto>
    </Pressionavel>
  );
}
type Grupo = 'ativos' | 'analise' | 'pausados' | 'fora';
const grupoDe = (p: Parceiro): Grupo => (p.situacao === 'aprovado' ? (p.pausado ? 'pausados' : 'ativos') : p.situacao === 'suspenso' || p.situacao === 'recusado' ? 'fora' : 'analise');

function Pessoas({ dados }: { dados: Dados }) {
  const [grupo, setGrupo] = useState<Grupo>('ativos');
  const [ordem, setOrdem] = useState<Ordem>('nota');
  const lista = dados.rede.parceiros.filter((p) => grupoDe(p) === grupo);
  const conta = (g: Grupo) => dados.rede.parceiros.filter((p) => grupoDe(p) === g).length;
  const medida = (p: Parceiro) => {
    const { convites, aceitos, visitas, pontuais } = p.indicadores;
    return { nota: notaDe(p) ?? 0, aceite: convites ? aceitos / convites : 0, horario: visitas ? pontuais / visitas : 0, servicos: p.servicos }[ordem];
  };
  const texto = (p: Parceiro) => {
    const { convites, aceitos, visitas, pontuais } = p.indicadores;
    return { nota: textoDaNota(notaDe(p)), aceite: porcento(aceitos, convites), horario: porcento(pontuais, visitas), servicos: String(p.servicos) }[ordem];
  };
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: espaco.g }}>
        {([['ativos', 'Ativos'], ['analise', 'Em análise'], ['pausados', 'Pausados'], ['fora', 'Fora']] as const).map(([valor, nome]) => <Aba key={valor} nome={`${nome} ${conta(valor)}`} marcada={grupo === valor} onPress={() => setGrupo(valor)} />)}
      </View>
      {grupo === 'ativos' && (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Texto tipo="apoio" cor="suave" style={{ flex: 1 }}>Comparando</Texto>
          <Botao testID="comparar" tipo="texto" icone="swap-vertical" titulo={medidas[ordem]} onPress={() => setOrdem(ordens[(ordens.indexOf(ordem) + 1) % ordens.length])} />
        </View>
      )}
      {!lista.length && <Vazio titulo="Ninguém aqui" />}
      <View>
        {lista.sort((a, b) => medida(b) - medida(a)).map((p, i) => (
          <View key={p.id}>
            {i > 0 && <Divisor />}
            <Item
              testID={`pessoa-${p.id}`} titulo={p.nome || 'Cadastro novo'} apoio={`${p.bairro || 'Sem área'}, até ${p.alcanceKm} km`} detalhe={grupo === 'ativos' ? undefined : p.pausado ? 'Pausou os convites' : nomeDaSituacao[p.situacao]} cor="atencao"
              onPress={() => abrir(`/gestao/parceiros/cadastro/${p.id}`)} esquerda={<Monograma nome={p.nome} cor={p.cor} lado={46} />}
              direita={grupo === 'ativos' ? <Texto tipo="secao">{texto(p)}</Texto> : undefined}
            />
          </View>
        ))}
      </View>
    </>
  );
}

function Dinheiro({ dados, recarregar }: { dados: Dados; recarregar: () => void }) {
  const cores = useCores();
  const cor = useCorDaPeca();
  const tinta = { sobra: cores.acao, custos: cor('colchao').b, eco: cor('tapete').b };
  const atual = dados.rede.comissaoPct;
  const [pct, setPct] = useState(atual);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [recado, setRecado] = useState<{ tom: 'certo' | 'erro'; texto: string } | null>(null);
  const s = simularComissao(dados.rede, dados.pedidos, pct);
  const agora = simularComissao(dados.rede, dados.pedidos, atual);
  const repasses = dados.rede.parceiros.map((p) => ({ p, ganhos: ganhosDe(p.id, dados.pedidos, dados.rede).filter((g) => g.estado === 'a_receber' || g.estado === 'retido') })).filter((x) => x.ganhos.length);
  const agir = async (chave: string, acao: () => Promise<unknown>, certo: string) => {
    if (ocupado) return;
    setOcupado(chave);
    try {
      await acao();
      setRecado({ tom: 'certo', texto: certo });
    } catch (e) {
      setRecado({ tom: 'erro', texto: mensagemDe(e) });
    }
    setOcupado(null);
    recarregar();
  };
  const diferenca = s.porHora - agora.porHora;
  return (
    <>
      {recado && <Aviso tom={recado.tom} texto={recado.texto} />}
      <View style={{ gap: espaco.p }}><Texto tipo="secao">E se a comissão fosse</Texto><Segmentos itens={[10, 15, 20, 25, 30].map((n) => ({ valor: String(n), nome: `${n}%` }))} valor={String(pct)} aoMudar={(v) => setPct(Number(v))} /></View>
      <View style={{ gap: espaco.m }}>
        <View accessible={false} style={{ flexDirection: 'row', height: 22, borderRadius: 11, overflow: 'hidden', gap: 2 }}>
          <View style={{ flexGrow: Math.max(s.liquido, 0), flexBasis: 0, backgroundColor: cores.acao }} />
          <View style={{ flexGrow: s.repasse - s.liquido, flexBasis: 0, backgroundColor: tinta.custos }} />
          <View style={{ flexGrow: s.comissao, flexBasis: 0, backgroundColor: tinta.eco }} />
        </View>
        {([['Sobra para os parceiros', s.liquido, 'sobra'], ['Custos deles', s.repasse - s.liquido, 'custos'], ['Eco Jato', s.comissao, 'eco']] as const).map(([nome, valor, chave]) => (
          <View key={nome} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: tinta[chave] }} />
            <Texto style={{ flex: 1 }}>{nome}</Texto><Texto tipo="secao">{curto(valor)}</Texto>
          </View>
        ))}
        <Texto cor="suave">{`${s.servicos} serviços, ${curto(s.bruto)}. O parceiro fica com cerca de ${curto(Math.round(s.porHora / 100) * 100)} por hora${diferenca ? `, ${curto(Math.abs(Math.round(diferenca / 100) * 100))} ${diferenca > 0 ? 'a mais' : 'a menos'} que hoje` : ''}.`}</Texto>
      </View>
      {pct !== atual && <Botao testID="usar-comissao" tipo="contorno" titulo={`Usar ${pct}% nos próximos convites`} ocupado={ocupado === 'pct'} onPress={() => void agir('pct', () => parceiros.gestaoParceiros.mudarComissao(pct), 'Vale só para convites novos. O combinado antes não muda.')} />}
      <Texto tipo="apoio" cor="atencao">Valores e porcentagens inventados, para os sócios compararem.</Texto>
      <View>
        <Texto tipo="secao">Repasses a liberar</Texto>
        {!repasses.length && <Texto cor="suave">Nenhum repasse pendente.</Texto>}
        {repasses.map(({ p, ganhos }, i) => {
          const livres = [...new Set(ganhos.filter((g) => g.estado === 'a_receber').map((g) => g.pedidoId))];
          const retidos = ganhos.filter((g) => g.estado === 'retido');
          return (
            <View key={p.id}>
              {i > 0 && <Divisor />}
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espaco.m, paddingVertical: espaco.m }}>
                <Monograma nome={p.nome} cor={p.cor} lado={42} />
                <View style={{ flex: 1, minWidth: 120 }}>
                  <Texto tipo="forte">{p.nome}</Texto>
                  <Texto>{curto(somar(ganhos).repasse)}</Texto>
                  {retidos.length > 0 && <Texto tipo="apoioForte" cor="atencao">{`${curto(somar(retidos).repasse)} em revisão`}</Texto>}
                </View>
                {livres.length > 0
                  ? <Botao testID={`liberar-${p.id}`} tipo="texto" titulo="Liberar" ocupado={ocupado === p.id} onPress={() => void agir(p.id, async () => { for (const id of livres) await parceiros.gestaoParceiros.pagar(id); }, `Repasse de ${p.nome} liberado na simulação.`)} />
                  : <Botao tipo="texto" titulo="Rever" onPress={() => abrir(`/gestao/parceiros/servico/${retidos[0].pedidoId}`)} />}
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}

function GestaoDeParceiros() {
  const [parte, setParte] = useState<Parte>('resolver');
  const { dados, erro, carregando, recarregar, pendentes } = usePainel();
  return (
    <Tela voltar titulo="Parceiros" direita={<SeloDemo curto />} atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}>
      <Segmentos itens={[{ valor: 'resolver', nome: 'Resolver', conta: pendentes.length }, { valor: 'mapa', nome: 'Mapa' }, { valor: 'pessoas', nome: 'Pessoas' }, { valor: 'dinheiro', nome: 'Dinheiro' }]} valor={parte} aoMudar={setParte} />
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {!dados && !erro && <><Esqueleto altura={88} /><Esqueleto altura={88} /><Esqueleto altura={88} /></>}
      {dados && parte === 'resolver' && <Resolver pendentes={pendentes} dados={dados} />}
      {dados && parte === 'mapa' && <Cobertura dados={dados} />}
      {dados && parte === 'pessoas' && <Pessoas dados={dados} />}
      {dados && parte === 'dinheiro' && <Dinheiro dados={dados} recarregar={recarregar} />}
    </Tela>
  );
}
export default soComParceiros(GestaoDeParceiros);
