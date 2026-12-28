import type { Foto } from '@/dominio/tipos';

/** As fotos ficam só neste navegador, fora do localStorage, que é pequeno. */
const abrir = () =>
  new Promise<IDBDatabase>((ok, erro) => {
    const p = indexedDB.open('ecojato-fotos', 1);
    p.onupgradeneeded = () => p.result.createObjectStore('fotos');
    p.onsuccess = () => ok(p.result);
    p.onerror = () => erro(p.error);
  });
async function usar<T>(modo: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const b = await abrir();
  try {
    return await new Promise<T>((ok, erro) => {
      const r = f(b.transaction('fotos', modo).objectStore('fotos'));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  } finally {
    b.close();
  }
}

const maior = 1600;
/** Redesenha a imagem: diminui o tamanho e joga fora local e dados da câmera. */
export async function guardarFoto(arquivo: File, id: string): Promise<Foto> {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, maior / Math.max(img.width, img.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(img.width * escala);
  tela.height = Math.round(img.height * escala);
  tela.getContext('2d')!.drawImage(img, 0, 0, tela.width, tela.height);
  img.close();
  const leve = await new Promise<Blob>((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('foto'))), 'image/jpeg', 0.82));
  await usar('readwrite', (o) => o.put(leve, id));
  return { id, uri: `foto:${id}`, em: new Date().toISOString() };
}
export const lerFoto = (uri: string) => usar<Blob | undefined>('readonly', (o) => o.get(uri.slice(5)));
export function apagarFotos(uris: string[]) {
  for (const u of uris) if (u.startsWith('foto:')) void usar('readwrite', (o) => o.delete(u.slice(5))).catch(() => undefined);
}
