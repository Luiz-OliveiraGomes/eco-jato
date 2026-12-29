import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { provas as regras, type TipoDeProva } from '@/parceiros/dominio/candidatura';
import { guardarProvas, tirarProva, useCandidatura } from '@/parceiros/estado/candidatura';
import { buscarFoto } from '@/recursos/fotos';
import { Aviso, Botao, Icone, Pressionavel, Texto, espaco, raio, useCores } from '@/ui';

const falhas = { sem_permissao: 'Libere a câmera nos ajustes do celular.', falhou: 'A foto não abriu. Tente de novo.', cancelou: '' };

/** Fotos de um tipo: tirar, escolher, ver e trocar. `soCamera`: tem de ser tirada na hora. */
export function Provas({ tipo, dica, soCamera }: { tipo: TipoDeProva; dica: string; soCamera?: boolean }) {
  const cores = useCores();
  const fotos = useCandidatura((s) => s.provas).filter((p) => p.tipo === tipo);
  const [falha, setFalha] = useState('');
  const { nome, min, max } = regras[tipo], uma = max === 1, rosto = tipo === 'rosto';
  const buscar = async (origem: 'camera' | 'galeria') => {
    setFalha('');
    const r = await buscarFoto(origem, uma ? 1 : max - fotos.length, { frente: soCamera || rosto, rosto });
    if ('fotos' in r) guardarProvas(tipo, r.fotos);
    else setFalha(falhas[r.motivo]);
  };
  const medida = uma ? { width: rosto ? 112 : 168, height: 112 } : { width: 96, height: 96 };
  return (
    <View style={{ gap: espaco.p }}>
      <View>
        <Texto tipo="secao">{nome}</Texto>
        <Texto tipo="apoio" cor="suave">{uma ? dica : `${dica} ${fotos.length} de ${max}${fotos.length < min ? `, mínimo ${min}` : ''}.`}</Texto>
      </View>
      {fotos.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
          {fotos.map((f, i) => (
            <View key={f.id}>
              {f.uri ? (
                <Image source={{ uri: f.uri }} style={{ ...medida, borderRadius: rosto ? 56 : raio.campo, backgroundColor: cores.linha }} contentFit="cover" accessibilityLabel={`${nome}, foto ${i + 1}`} />
              ) : (
                <View accessible accessibilityLabel={`${nome}, foto ${i + 1}, já enviada`} style={{ ...medida, borderRadius: raio.campo, backgroundColor: cores.linha, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                  <Icone nome="check" cor="acao" />
                  <Texto tipo="apoio">Enviada</Texto>
                </View>
              )}
              <Pressionavel
                accessibilityLabel={`Tirar foto ${i + 1} de ${nome}`} hitSlop={10} onPress={() => tirarProva(f.id)}
                style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: cores.superficie, alignItems: 'center', justifyContent: 'center' }}>
                <Icone nome="close" tamanho={18} />
              </Pressionavel>
            </View>
          ))}
        </View>
      )}
      {(uma || fotos.length < max) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
          <Botao testID={`camera-${tipo}`} tipo="contorno" icone="camera-outline" titulo={uma && fotos.length ? 'Tirar outra' : 'Tirar foto'} onPress={() => void buscar('camera')} />
          {!soCamera && <Botao testID={`galeria-${tipo}`} tipo="texto" titulo="Da galeria" onPress={() => void buscar('galeria')} />}
        </View>
      )}
      {!!falha && <Aviso tom="erro" texto={falha} />}
    </View>
  );
}
