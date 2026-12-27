import { router, useIsFocused, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, ScrollView, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { useRascunho } from '@/estado/rascunho';
import { buscar, quantosFiltros, semFiltros, type Profissional, type Resultado } from '@/parceiros/dominio/busca';
import { textoDaNota } from '@/parceiros/dominio/regras';
import { parceiros, useBusca } from '@/parceiros/estado/mundo';
import { useOnde } from '@/parceiros/estado/pedido';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { EscolherBairro } from '@/parceiros/ui/EscolherBairro';
import { FolhaDeFiltros } from '@/parceiros/ui/FolhaDeFiltros';
import { LinhaProfissional, curto } from '@/parceiros/ui/LinhaProfissional';
import { Mapa } from '@/parceiros/ui/Mapa';
import { Painel, type Nivel } from '@/parceiros/ui/Painel';
import { Aviso, Botao, BotaoIcone, Divisor, Esqueleto, Icone, Pressionavel, Texto, Vazio, espaco, margem, raio, sombra, useCores } from '@/ui';

const vazios: Record<NonNullable<Resultado['vazio']>, { titulo: string; apoio: string; acao: 'bairro' | 'filtros' | null }> = {
  sem_cobertura: { titulo: 'Ninguém atende aqui ainda', apoio: 'Tente um bairro vizinho.', acao: 'bairro' },
  ninguem_faz_tudo: { titulo: 'Ninguém faz todas as peças', apoio: 'Separe em dois pedidos.', acao: null },
  agenda_cheia: { titulo: 'Agendas cheias', apoio: 'Sem horário nas próximas duas semanas.', acao: 'bairro' },
  filtros: { titulo: 'Ninguém com estes filtros', apoio: 'Tire um deles para ver mais gente.', acao: 'filtros' },
};

function Profissionais() {
  const cores = useCores();
  const naFrente = useIsFocused();
  const margens = useSafeAreaInsets();
  // No Android, o teclado da busca entra nesta margem. A barra do aparelho nunca passa de 60.
  const area = { ...margens, bottom: Math.min(margens.bottom, 60) };
  const { width, height, fontScale } = useWindowDimensions();
  const { pedido, fixo } = useLocalSearchParams<{ pedido?: string; fixo?: string }>();
  const pecas = useRascunho((s) => s.rascunho.pecas);
  const { onde, conhecido } = useOnde();
  // Com pedido em andamento o bairro é o da visita.
  const travado = !!pedido || (!!fixo && conhecido);
  const { filtros, filtrar } = useBusca();
  const { dados: doPedido } = useConsulta(async () => (pedido ? parceiros.cliente.pedido(pedido) : null), pedido);
  const alvo = doPedido?.pecas ?? pecas;
  const chave = `${onde.nome}${onde.cidade}${alvo.map((p) => p.id + p.quantidade).join()}`;
  const { dados: lidos, erro, recarregar } = useConsulta(async () => ({ chave, gente: await parceiros.procura.profissionais({ bairro: onde.nome, cidade: onde.cidade, pecas: alvo }) }), chave);
  // Quem atendia o bairro anterior não aparece sob o nome do novo.
  const dados = lidos?.chave === chave ? lidos.gente : null;
  const [nivel, setNivel] = useState<Nivel>('mapa');
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [folha, setFolha] = useState<'filtros' | 'bairro' | null>(null);
  const cartoes = useRef<ComponentRef<typeof ScrollView>>(null);

  const r = dados && buscar(dados, filtros);
  const lista = r?.lista ?? [];
  const atual = lista.find((p) => p.id === escolhido) ?? null;
  const letra = Math.min(fontScale, 1.6);
  const baixo = Math.round(178 + 62 * (letra - 1) * 1.6 + area.bottom);
  const alto = height - area.top - 72;
  const passo = Math.min(width - margem * 2 - 20, 420) + espaco.m;

  useEffect(() => {
    if (nivel !== 'lista') return;
    const voltar = BackHandler.addEventListener('hardwareBackPress', () => { setNivel('mapa'); return true; });
    return () => voltar.remove();
  }, [nivel]);

  const mostrar = (id: string) => {
    setEscolhido(id);
    const i = lista.findIndex((p) => p.id === id);
    if (i >= 0) cartoes.current?.scrollTo({ x: i * passo, animated: true });
  };
  const abrir = (p: Profissional) => {
    setEscolhido(p.id);
    router.push({ pathname: '/profissionais/[id]', params: { id: p.id, ...(pedido && { pedido }) } } as unknown as Href);
  };
  const motivo = r?.vazio ? vazios[r.vazio] : null;
  const vazio = motivo && travado && motivo.acao === 'bairro' ? { ...motivo, apoio: 'Deixe a Eco Jato procurar.', acao: null } : motivo;
  const semGente = vazio && (
    <Vazio
      titulo={vazio.titulo} apoio={vazio.apoio}
      acao={vazio.acao === 'bairro' ? { titulo: 'Trocar bairro', onPress: () => setFolha('bairro') } : vazio.acao === 'filtros' ? { titulo: 'Limpar filtros', onPress: () => filtrar(semFiltros) } : undefined}
    />
  );
  const problema = !!erro && !dados && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />;
  const n = quantosFiltros(filtros);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: cores.fundo }}>
      {naFrente && <StatusBar style="auto" />}
      <Mapa
        topo={area.top + 72} baixo={baixo - 20} onde={onde} selecionado={atual?.id} aoSelecionar={mostrar}
        marcadores={lista.map((p) => ({ id: p.id, x: p.x, y: p.y, nome: p.nome, cor: p.cor, rotulo: p.centavos !== null ? curto(p.centavos) : textoDaNota(p.resumo.total ? p.resumo.soma / p.resumo.total : null) }))}
        areas={atual ? [{ id: atual.id, x: atual.x, y: atual.y, km: atual.alcanceKm, cor: atual.cor }] : []}
        foco={atual ? { chave: atual.id, x: atual.x, y: atual.y } : { chave: `${onde.nome}${onde.cidade}`, x: onde.x, y: onde.y, km: 4.5 }}
      />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: area.top + espaco.p, left: espaco.m, right: espaco.m, flexDirection: 'row', gap: espaco.p }}>
        <View style={{ borderRadius: 24, backgroundColor: cores.superficie, boxShadow: sombra }}><BotaoIcone testID="voltar" icone="arrow-left" nome="Voltar" onPress={() => router.back()} /></View>
        <Pressionavel testID="trocar-bairro" disabled={travado} onPress={() => setFolha('bairro')} accessibilityLabel={travado ? `Perto de ${onde.nome}` : `Perto de ${onde.nome}. Trocar bairro`} style={{ flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: cores.superficie, boxShadow: sombra, paddingHorizontal: espaco.g, flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
          <Icone nome="map-marker" cor="acao" tamanho={20} />
          <Texto tipo="forte" numberOfLines={1} style={{ flex: 1 }}>{onde.nome}</Texto>
          {!travado && <Icone nome="chevron-down" cor="suave" tamanho={20} />}
        </Pressionavel>
        <View style={{ borderRadius: 24, backgroundColor: n ? cores.acao : cores.superficie, boxShadow: sombra }}>
          <BotaoIcone testID="filtros" icone="tune-variant" cor={n ? 'sobreAcao' : 'texto'} nome={n ? `Filtros, ${n} ligados` : 'Filtros'} onPress={() => setFolha('filtros')} />
        </View>
      </View>
      <Painel
        nivel={nivel} aoMudar={setNivel} baixo={baixo} alto={alto} rodape={area.bottom + espaco.xxg}
        cabecalho={
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: margem, paddingRight: espaco.p, minHeight: 48 }}>
            <Texto tipo="secao" accessibilityLiveRegion="polite" style={{ flex: 1 }} numberOfLines={1}>{!dados ? 'Procurando' : `${lista.length} por perto`}</Texto>
            <Botao testID="mapa-ou-lista" tipo="texto" icone={nivel === 'mapa' ? 'format-list-bulleted' : 'map-outline'} titulo={nivel === 'mapa' ? 'Lista' : 'Mapa'} onPress={() => setNivel(nivel === 'mapa' ? 'lista' : 'mapa')} />
          </View>
        }
        noMapa={
          problema || vazio || !dados ? (
            <View style={{ paddingHorizontal: margem }}>
              {problema || (vazio ? (
                <Pressionavel onPress={() => (vazio.acao === 'bairro' ? setFolha('bairro') : vazio.acao === 'filtros' ? filtrar(semFiltros) : setNivel('lista'))} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 72 }}>
                  <View style={{ flex: 1 }}><Texto tipo="forte">{vazio.titulo}</Texto><Texto tipo="apoio" cor="suave">{vazio.apoio}</Texto></View>
                  {vazio.acao && <Texto tipo="forte" cor="acao">{vazio.acao === 'bairro' ? 'Trocar' : 'Limpar'}</Texto>}
                </Pressionavel>
              ) : <Esqueleto altura={84} />)}
            </View>
          ) : (
            <ScrollView
              ref={cartoes} horizontal showsHorizontalScrollIndicator={false} snapToInterval={passo} decelerationRate="fast"
              onMomentumScrollEnd={(e) => { const p = lista[Math.round(e.nativeEvent.contentOffset.x / passo)]; if (p) setEscolhido(p.id); }}
              contentContainerStyle={{ paddingHorizontal: margem, gap: espaco.m, paddingBottom: espaco.g }}>
              {lista.map((p) => (
                <View key={p.id} style={{ width: passo - espaco.m, paddingHorizontal: espaco.m, borderRadius: raio.cartao, backgroundColor: cores.superficie, borderWidth: 2, borderColor: p.id === atual?.id ? cores.acao : cores.superficie }}>
                  <LinhaProfissional p={p} aoTocar={() => abrir(p)} />
                </View>
              ))}
            </ScrollView>
          )
        }
        naLista={
          <View style={{ paddingHorizontal: margem }}>
            {problema || semGente || (!dados && <View style={{ gap: espaco.m }}><Esqueleto altura={76} /><Esqueleto altura={76} /><Esqueleto altura={76} /></View>)}
            {lista.map((p, i) => <View key={p.id}>{i > 0 && <Divisor />}<LinhaProfissional p={p} aoTocar={() => abrir(p)} /></View>)}
            {lista.length > 0 && <Texto tipo="apoio" cor="suave" style={{ paddingTop: espaco.g }}>Pessoas e valores inventados. Distância estimada até o centro do bairro. Primeiro os mais perto; no empate, quem fez menos serviços.</Texto>}
          </View>
        }
      />
      <FolhaDeFiltros aberta={folha === 'filtros'} aoFechar={() => setFolha(null)} quantos={lista.length} comPreco={alvo.length > 0} />
      <EscolherBairro aberta={folha === 'bairro'} aoFechar={() => setFolha(null)} aoEscolher={(b) => { useBusca.setState({ bairro: { nome: b.nome, cidade: b.cidade } }); setEscolhido(null); setFolha(null); }} />
    </GestureHandlerRootView>
  );
}
export default soComParceiros(Profissionais);
