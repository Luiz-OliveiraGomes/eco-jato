import * as ImagePicker from 'expo-image-picker';
import type { Foto } from '@/dominio/tipos';
import { novoId } from '@/estado/demo';

export type RespostaFoto = { fotos: Foto[] } | { motivo: 'cancelou' | 'sem_permissao' | 'falhou' };

/** Sem metadados: a posição onde a foto foi tirada não entra no pedido. */
const opcoes: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, exif: false };

export async function buscarFoto(origem: 'camera' | 'galeria', limite = 3): Promise<RespostaFoto> {
  try {
    if (origem === 'camera') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return { motivo: 'sem_permissao' };
    }
    const r = origem === 'camera'
      ? await ImagePicker.launchCameraAsync(opcoes)
      : await ImagePicker.launchImageLibraryAsync({ ...opcoes, allowsMultipleSelection: true, selectionLimit: limite });
    if (r.canceled) return { motivo: 'cancelou' };
    return { fotos: r.assets.slice(0, limite).map((a) => ({ id: novoId(), uri: a.uri, em: new Date().toISOString() })) };
  } catch {
    return { motivo: 'falhou' };
  }
}
