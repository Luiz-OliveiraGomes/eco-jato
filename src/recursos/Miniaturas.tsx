import { Image } from 'expo-image';
import { View } from 'react-native';
import type { Foto } from '@/dominio/tipos';
import { Icone, Pressionavel, espaco, raio, useCores } from '@/ui';

export function Miniaturas({ fotos, aoTirar, nome, tamanho = 88 }: { fotos: Foto[]; aoTirar?: (f: Foto) => void; nome: string; tamanho?: number }) {
  const cores = useCores();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
      {fotos.map((f, i) => (
        <View key={f.id}>
          <Image source={{ uri: f.uri }} style={{ width: tamanho, height: tamanho, borderRadius: raio.campo, backgroundColor: cores.linha }} contentFit="cover" cachePolicy="none" accessibilityLabel={`Foto ${i + 1} de ${nome}`} />
          {aoTirar && (
            <Pressionavel
              accessibilityLabel={`Tirar foto ${i + 1}`} hitSlop={10} onPress={() => aoTirar(f)}
              style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: cores.superficie, alignItems: 'center', justifyContent: 'center' }}>
              <Icone nome="close" tamanho={18} />
            </Pressionavel>
          )}
        </View>
      ))}
    </View>
  );
}
