import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { reduzirFoto } from '@/dominio/fotos';
import type { Foto } from '@/dominio/tipos';
import { apagarArquivos, novoId } from '@/estado/servidor';

export type RespostaFoto = { fotos: Foto[] } | { motivo: 'cancelou' | 'sem_permissao' | 'falhou' };

const opcoes: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };

/**
 * Regrava a foto só com os pontos da imagem. O expo-image-picker copia os metadados
 * para o arquivo, inclusive a localização, mesmo com `exif: false`.
 */
async function semMetadados(a: ImagePicker.ImagePickerAsset, rosto?: boolean): Promise<string> {
  try {
    const imagem = ImageManipulator.manipulate(a.uri);
    if (rosto) {
      const lado = Math.min(a.width, a.height);
      imagem.crop({ originX: Math.round((a.width - lado) / 2), originY: Math.round((a.height - lado) / 2), width: lado, height: lado }).resize({ width: Math.min(480, lado) });
    }
    const medida = rosto ? null : reduzirFoto(a.width, a.height);
    if (medida) imagem.resize(medida);
    const pronta = await (await imagem.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    return pronta.uri;
  } finally {
    apagarArquivos([a.uri]);
  }
}

/** `frente`: abre a câmera do rosto. `rosto`: a foto do perfil, quadrada e pequena. */
export async function buscarFoto(origem: 'camera' | 'galeria', limite = 3, { frente, rosto }: { frente?: boolean; rosto?: boolean } = {}): Promise<RespostaFoto> {
  try {
    if (origem === 'camera') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return { motivo: 'sem_permissao' };
    }
    const r = origem === 'camera'
      ? await ImagePicker.launchCameraAsync({ ...opcoes, ...(frente && { cameraType: ImagePicker.CameraType.front }) })
      : await ImagePicker.launchImageLibraryAsync({ ...opcoes, allowsMultipleSelection: limite > 1, selectionLimit: limite });
    if (r.canceled) return { motivo: 'cancelou' };
    const fotos: Foto[] = [];
    for (const a of r.assets.slice(0, limite)) {
      fotos.push({ id: novoId(), uri: await semMetadados(a, rosto), em: new Date().toISOString() });
    }
    return { fotos };
  } catch {
    return { motivo: 'falhou' };
  }
}
