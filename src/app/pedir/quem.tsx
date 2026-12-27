import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { duracaoMinutos } from '@/dominio/estimativa';
import { useRascunho } from '@/estado/rascunho';
import { naoServePor, precoDasPecas } from '@/parceiros/dominio/regras';
import { useBusca, useParceiros } from '@/parceiros/estado/mundo';
import { escolhaServe, useOnde } from '@/parceiros/estado/pedido';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { EscolherBairro } from '@/parceiros/ui/EscolherBairro';
import { curto } from '@/parceiros/ui/LinhaProfissional';
import { MiniMapa } from '@/parceiros/ui/MiniMapa';
import { Monograma } from '@/parceiros/ui/Monograma';
import { SeloDemo } from '@/recursos/SeloDemo';
import { passos } from '@/recursos/pedir';
import { Aviso, Botao, Icone, Pressionavel, Tela, Texto, espaco, raio, sombra, useCores } from '@/ui';

function Quem() {
  const cores = useCores();
  const daRevisao = useLocalSearchParams<{ de?: string }>().de === 'revisao';
  const { rascunho, alterar } = useRascunho();
  const { escolha, escolher } = useParceiros();
  const { onde, conhecido } = useOnde();
  const [bairro, setBairro] = useState(false);
  const minutos = Math.max(30, Math.round(duracaoMinutos(rascunho.pecas) / 30) * 30);
  const serve = escolhaServe(escolha, rascunho);
  const pessoa = escolha?.modo === 'escolhido' ? escolha : null;
  const irAoMapa = () => {
    useBusca.setState({ bairro: null });
    router.push('/profissionais?fixo=1' as Href);
  };
  const eco = () => {
    if (escolha?.modo !== 'eco') alterar((r) => ({ ...r, horario: null }));
    escolher({ modo: 'eco' });
  };
  const cartao = (marcado: boolean) => ({
    borderRadius: raio.cartao, backgroundColor: cores.superficie, boxShadow: sombra, overflow: 'hidden', borderWidth: 2.5, borderColor: marcado ? cores.acao : cores.superficie,
  }) as const;
  return (
    <Tela
      voltar direita={<SeloDemo />} passo={{ atual: passos.fotos, total: passos.total }} titulo="Quem vai limpar?"
      rodape={<Botao testID="continuar-quem" titulo="Continuar" desligado={!serve || !conhecido} porque={!conhecido ? 'Diga o bairro' : 'Escolha uma das opções'} onPress={() => (daRevisao && rascunho.horario ? router.back() : router.push('/pedir/horario'))} />}>
      {!conhecido && <Aviso tom="atencao" icone="map-marker-question-outline" texto="Seu bairro ainda não está no mapa." acao={{ titulo: 'Escolher bairro', onPress: () => setBairro(true) }} />}
      {pessoa && !serve && <Aviso tom="atencao" texto={`${pessoa.nome} não ${naoServePor(pessoa, rascunho.endereco, rascunho.pecas) === 'bairro' ? 'atende este bairro' : 'faz todas as peças deste pedido'}.`} />}
      <Pressionavel testID="escolher-no-mapa" onPress={irAoMapa} accessibilityState={{ selected: !!pessoa && serve }} accessibilityLabel={pessoa ? `${pessoa.nome}, por ${curto(precoDasPecas(rascunho.pecas, pessoa.fator))}. Trocar no mapa` : 'Eu escolho no mapa'} style={cartao(!!pessoa && serve)}>
        <MiniMapa onde={onde} altura={164} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, padding: espaco.g }}>
          {pessoa && <Monograma nome={pessoa.nome} cor={pessoa.cor} lado={46} />}
          <View style={{ flex: 1 }}>
            <Texto tipo="secao">{pessoa ? pessoa.nome : 'Eu escolho'}</Texto>
            <Texto tipo="apoio" cor="suave">{pessoa ? `${curto(precoDasPecas(rascunho.pecas, pessoa.fator))}. Toque para trocar` : 'Preço, nota e agenda no mapa'}</Texto>
          </View>
          <Icone nome={pessoa && serve ? 'check-circle' : 'arrow-right'} cor="acao" />
        </View>
      </Pressionavel>
      <Pressionavel testID="eco-escolhe" vibrar onPress={eco} accessibilityRole="radio" accessibilityState={{ checked: escolha?.modo === 'eco' }} style={[cartao(escolha?.modo === 'eco'), { padding: espaco.g, flexDirection: 'row', alignItems: 'center', gap: espaco.m }]}>
        <View style={{ flex: 1, gap: espaco.mini }}>
          <Texto tipo="secao">A Eco Jato escolhe</Texto>
          <Texto tipo="apoio" cor="suave">{`${curto(precoDasPecas(rascunho.pecas))}. Você aprova o nome antes`}</Texto>
        </View>
        <Icone nome={escolha?.modo === 'eco' ? 'check-circle' : 'circle-outline'} cor={escolha?.modo === 'eco' ? 'acao' : 'borda'} />
      </Pressionavel>
      <Texto tipo="apoio" cor="suave">{`Serviço de cerca de ${minutos < 60 ? `${minutos} min` : `${String(minutos / 60).replace('.', ',')} h`}.`}</Texto>
      <EscolherBairro
        aberta={bairro} aoFechar={() => setBairro(false)}
        aoEscolher={(b) => { alterar((r) => ({ ...r, horario: null, endereco: { ...r.endereco, bairro: b.nome, cidade: b.cidade } })); useBusca.setState({ bairro: null }); setBairro(false); }}
      />
    </Tela>
  );
}
export default soComParceiros(Quem);
