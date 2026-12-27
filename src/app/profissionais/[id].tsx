import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { catalogo } from '@/dominio/catalogo';
import { ErroApp, mensagemDe } from '@/dominio/erro';
import type { Horario } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { useRascunho } from '@/estado/rascunho';
import { precoInicial, textoKm } from '@/parceiros/dominio/regras';
import { parceiros, useBusca, useParceiros } from '@/parceiros/estado/mundo';
import { escolhaServe, useOnde } from '@/parceiros/estado/pedido';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { AntesDepois } from '@/parceiros/ui/AntesDepois';
import { curto, precoDe, proximaTexto } from '@/parceiros/ui/LinhaProfissional';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Monograma } from '@/parceiros/ui/Monograma';
import { Estrelas, Nota } from '@/parceiros/ui/Nota';
import { continuarPedido } from '@/recursos/pedir';
import { EscolherHorario } from '@/recursos/EscolherHorario';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, Botao, Divisor, Esqueleto, Quadro, Tela, Texto, espaco, margem, raio } from '@/ui';

function Perfil() {
  const { id, pedido } = useLocalSearchParams<{ id: string; pedido?: string }>();
  const { width } = useWindowDimensions();
  const { rascunho, alterar } = useRascunho();
  const { onde: doRascunho } = useOnde();
  const [horario, setHorario] = useState<Horario | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const { dados, erro, recarregar } = useConsulta(async () => {
    const antigo = pedido ? await parceiros.cliente.pedido(pedido) : null;
    const pecas = antigo?.pecas ?? rascunho.pecas;
    const onde = antigo ? { bairro: antigo.endereco.bairro, cidade: antigo.endereco.cidade } : { bairro: doRascunho.nome, cidade: doRascunho.cidade };
    return { p: await parceiros.procura.profissional(id, { ...onde, pecas }), antigo, pecas };
  }, `${id}${pedido ?? ''}`);
  if (!dados) return <Tela voltar>{erro ? <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} /> : <><Esqueleto altura={120} /><Esqueleto altura={180} /></>}</Tela>;
  const { p, antigo, pecas } = dados;
  const preco = precoDe(p);
  const nome = p.nome.split(' ')[0];
  const serve = p.atendeArea && p.atendePecas && !!p.proxima;
  const porque = !p.atendeArea ? 'Não atende o seu bairro' : !p.atendePecas ? 'Não faz todas as peças' : 'Agenda cheia';
  // O horário do pedido só vale se couber na agenda desta pessoa.
  const mesmo = antigo && p.dias.some((d) => d.data === antigo.horario.data && d.janelas.some((j) => j.inicio === antigo.horario.inicio)) ? antigo.horario : null;
  const marcado = horario ?? mesmo;

  const escolher = async () => {
    if (!antigo) {
      const antes = useParceiros.getState().escolha;
      if (antes?.modo !== 'escolhido' || antes.parceiroId !== p.id) alterar((r) => ({ ...r, horario: null }));
      useParceiros.getState().escolher({ modo: 'escolhido', parceiroId: p.id, nome: p.nome, cor: p.cor, fator: p.fator, especialidades: p.especialidades, x: p.x, y: p.y, alcanceKm: p.alcanceKm });
      if (!pecas.length) return router.dismissTo('/');
      // Escolha feita olhando outro bairro volta para a etapa que explica o motivo.
      useBusca.setState({ bairro: null });
      if (!rascunho.endereco.bairro) return continuarPedido();
      return router.push(escolhaServe(useParceiros.getState().escolha, rascunho) ? '/pedir/horario' : '/pedir/quem');
    }
    if (ocupado || !marcado) return;
    setOcupado(true);
    setFalha(null);
    try {
      await parceiros.procura.trocar(antigo.id, { modo: 'escolhido', parceiroId: p.id }, marcado);
      router.dismissTo('/');
      router.push(`/pedido/${antigo.id}`);
    } catch (e) {
      setFalha(e);
      if (e instanceof ErroApp && e.codigo === 'HORARIO_OCUPADO') setHorario(null);
      recarregar();
    }
    setOcupado(false);
  };

  return (
    <Tela
      voltar direita={<SeloDemo curto />}
      palco={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g, paddingBottom: espaco.p }}>
          <Monograma nome={p.nome} cor={p.cor} lado={84} />
          <View style={{ flex: 1, gap: espaco.mini }}>
            <Texto tipo="titulo" cor="sobrePalco">{p.nome}</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m }}>
              <Nota resumo={p.resumo} cor="sobrePalco" completa />
              <Texto tipo="apoio" cor="palcoSuave">{p.servicos ? `${p.servicos} serviços` : 'Primeiros serviços'}</Texto>
            </View>
          </View>
        </View>
      }
      rodape={
        <View style={{ gap: espaco.p }}>
          {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g }}>
            <View>
              <Texto tipo="apoio" cor="suave">{preco.aPartir ? 'Desde' : 'Seu pedido'}</Texto>
              <Texto tipo="secao">{preco.texto}</Texto>
            </View>
            <View style={{ flex: 1 }}>
              <Botao testID="escolher-profissional" titulo={antigo ? `Convidar ${nome}` : `Escolher ${nome}`} ocupado={ocupado} desligado={!serve || (!!antigo && !marcado)} porque={!serve ? porque : 'Escolha um horário'} onPress={() => void escolher()} />
            </View>
          </View>
        </View>
      }>
      <Texto>{p.sobre}</Texto>
      <Texto tipo="forte" cor="acao">{`Livre ${proximaTexto(p).toLowerCase()}`}</Texto>
      {antigo && (
        <View style={{ gap: espaco.m }}>
          <Texto tipo="secao">Horário</Texto>
          {mesmo && !horario && <Texto tipo="apoio" cor="suave">{`Mantém ${nomeDoDia(mesmo.data, new Date()).toLowerCase()}, ${textoDaJanela(mesmo)}.`}</Texto>}
          <EscolherHorario duracaoMin={antigo.duracaoMin} escolhido={marcado} aoEscolher={setHorario} agenda={{ chave: p.id, buscar: () => parceiros.procura.dias(p.id, antigo.duracaoMin, antigo.id) }} />
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margem, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.g }}>
        {p.especialidades.map((tipo) => (
          <View key={tipo} accessible accessibilityLabel={`${catalogo[tipo].nome}, desde ${curto(precoInicial(tipo, p.fator))}`} style={{ alignItems: 'center', width: 92 }}>
            <Quadro peca={{ tipo, opcoes: Object.fromEntries(catalogo[tipo].grupos.map((g) => [g.chave, g.opcoes[0].valor])) }} lado={76} />
            <Texto tipo="apoioForte" style={{ textAlign: 'center', paddingTop: 6 }}>{catalogo[tipo].nome}</Texto>
            <Texto tipo="apoio" cor="suave">{curto(precoInicial(tipo, p.fator))}</Texto>
          </View>
        ))}
      </ScrollView>
      <Texto tipo="apoio" cor="atencao">Preços iniciais inventados para teste.</Texto>

      {p.portfolio.length > 0 && (
        <View style={{ gap: espaco.m }}>
          <Texto tipo="secao">Antes e depois</Texto>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margem, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.m }}>
            {p.portfolio.map((t) => <AntesDepois key={t.id} tipo={t.tipo} titulo={t.titulo} largura={Math.min(width - margem * 3, 300)} />)}
          </ScrollView>
          <Texto tipo="apoio" cor="suave">Desenhos de exemplo. Fotos reais só com autorização do cliente.</Texto>
        </View>
      )}

      <View style={{ gap: espaco.m }}>
        <Texto tipo="secao">Onde atende</Texto>
        <View style={{ height: 190, borderRadius: raio.cartao, overflow: 'hidden' }}>
          <Mapa parado foco={{ chave: p.id, x: p.x, y: p.y, km: p.alcanceKm }} areas={[{ id: p.id, x: p.x, y: p.y, km: p.alcanceKm, cor: p.cor }]} marcadores={[]} />
        </View>
        <Texto tipo="apoio" cor="suave">{`Região de ${p.bairro}, área aproximada. Cerca de ${textoKm(p.km)} do seu bairro.`}</Texto>
      </View>

      <View style={{ gap: espaco.p }}>
        <Texto tipo="secao">Avaliações</Texto>
        {!p.avaliacoes.length && <Texto cor="suave">Ainda sem avaliações. A Eco Jato conferiu o cadastro de exemplo.</Texto>}
        {p.avaliacoes.slice(0, 5).map((a, i) => (
          <View key={a.id}>
            {i > 0 && <Divisor />}
            <View style={{ paddingVertical: espaco.m, gap: 2 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Estrelas nota={a.nota} />
                <Texto tipo="apoio" cor="suave">{a.autor}</Texto>
              </View>
              {!!(a.texto || a.marcas.length) && <Texto>{a.texto || a.marcas.join(', ')}</Texto>}
            </View>
          </View>
        ))}
      </View>
    </Tela>
  );
}
export default soComParceiros(Perfil);
