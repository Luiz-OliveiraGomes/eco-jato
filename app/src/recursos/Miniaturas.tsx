import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Foto } from '@/dominio/tipos';
import { abrirFoto } from '@/estado/servidor';
import { Icone, Pressionavel, espaco, raio, useCores } from '@/ui';

/** `foto:<id>` está no servidor e só abre para quem pode ver o pedido. As outras são deste aparelho. */
function useEndereco({ id, uri }: Foto) {
  const fora = uri.startsWith('foto:');
  const [aberta, setAberta] = useState<{ id: string; uri: string } | null>(null);
  useEffect(() => {
    if (!fora) return;
    let vivo = true;
    abrirFoto(id).then((v) => vivo && setAberta({ id, uri: v }), () => undefined);
    return () => void (vivo = false);
  }, [fora, id]);
  return fora ? (aberta?.id === id ? aberta.uri : null) : uri;
}
function Miniatura({ foto, nome, tamanho }: { foto: Foto; nome: string; tamanho: number }) {
  const cores = useCores();
  const uri = useEndereco(foto);
  return <Image source={uri ? { uri } : null} style={{ width: tamanho, height: tamanho, borderRadius: raio.campo, backgroundColor: cores.linha }} contentFit="cover" cachePolicy="none" accessibilityLabel={nome} />;
}

export function Miniaturas({ fotos, aoTirar, nome, tamanho = 88 }: { fotos: Foto[]; aoTirar?: (f: Foto) => void; nome: string; tamanho?: number }) {
  const cores = useCores();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
      {fotos.map((f, i) => (
        <View key={f.id}>
          <Miniatura foto={f} nome={`Foto ${i + 1} de ${nome}`} tamanho={tamanho} />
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
