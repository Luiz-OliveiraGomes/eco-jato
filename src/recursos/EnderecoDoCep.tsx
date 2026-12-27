import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { buscarEndereco } from '@/dados/cep';
import { useRascunho } from '@/estado/rascunho';
import { Aviso, Entra, Esqueleto, Icone, Texto, espaco, raio, sombra, useCores } from '@/ui';

/** Rua e bairro do CEP escrito, já guardados no pedido. Sem resposta, a pessoa segue e escreve a rua depois. */
export function EnderecoDoCep({ cep }: { cep: string }) {
  const cores = useCores();
  const { endereco } = useRascunho((s) => s.rascunho);
  const alterar = useRascunho((s) => s.alterar);
  const [vez, setVez] = useState(0);
  const [resposta, setResposta] = useState<{ cep: string; vez: number; estado: 'achou' | 'nao_existe' | 'falhou' } | null>(null);
  const temEndereco = !!(endereco.rua || endereco.bairro);
  const atual = resposta?.cep === cep && resposta.vez === vez ? resposta.estado : null;
  const buscar = !temEndereco && !atual;

  useEffect(() => {
    if (!buscar) return;
    let valendo = true;
    buscarEndereco(cep).then((r) => {
      if (!valendo) return;
      if (r.estado === 'achou') alterar((x) => ({ ...x, endereco: { ...x.endereco, rua: r.rua, bairro: r.bairro, cidade: r.cidade } }));
      setResposta({ cep, vez, estado: r.estado });
    });
    return () => {
      valendo = false;
    };
  }, [buscar, cep, vez, alterar]);

  if (buscar) return <Esqueleto altura={80} />;
  if (atual === 'nao_existe') return <Aviso tom="atencao" texto="Não achamos esse CEP. Confira o número ou siga e escreva a rua depois." />;
  if (atual === 'falhou') return <Aviso texto="Não deu para buscar a rua. Pode seguir e escrever depois." acao={{ titulo: 'Tentar de novo', onPress: () => setVez(vez + 1) }} />;

  const titulo = endereco.rua || endereco.bairro || endereco.cidade;
  const apoio = endereco.rua ? [endereco.bairro, endereco.cidade].filter(Boolean).join(', ') : 'Você escreve a rua mais adiante.';
  return (
    <Entra>
      <View
        testID="endereco-do-cep" accessible accessibilityLiveRegion="polite" accessibilityLabel={`${titulo}. ${apoio}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, padding: espaco.m, minHeight: 80, borderRadius: raio.cartao, backgroundColor: cores.superficie, boxShadow: sombra }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: cores.palco, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="map-marker" cor="sobrePalco" tamanho={26} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto tipo="secao">{titulo}</Texto>
          <Texto tipo="apoio" cor="suave">{apoio}</Texto>
        </View>
      </View>
    </Entra>
  );
}
