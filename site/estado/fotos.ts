import type { Foto } from '@/dominio/tipos';
import { chamar } from './remoto';

/** Até o envio, as fotos ficam só neste navegador, fora do localStorage, que é pequeno. */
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

const maior = 1600, pesoMaximo = 1_300_000;
/** Redesenha a imagem: diminui o tamanho e joga fora local e dados da câmera. */
export async function guardarFoto(arquivo: File, id: string): Promise<Foto> {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, maior / Math.max(img.width, img.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(img.width * escala);
  tela.height = Math.round(img.height * escala);
  tela.getContext('2d')!.drawImage(img, 0, 0, tela.width, tela.height);
  img.close();
  const salvar = (qualidade: number) => new Promise<Blob>((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('foto'))), 'image/jpeg', qualidade));
  let leve = await salvar(0.82);
  if (leve.size > pesoMaximo) leve = await salvar(0.55);
  await usar('readwrite', (o) => o.put(leve, id));
  return { id, uri: `foto:${id}`, em: new Date().toISOString() };
}
const lerDaqui = (id: string) => usar<Blob | undefined>('readonly', (o) => o.get(id)).catch(() => undefined);
/** A deste navegador; em outro aparelho, a que foi com o pedido. */
export async function lerFoto(uri: string): Promise<Blob> {
  const id = uri.slice(5);
  const daqui = await lerDaqui(id);
  if (daqui) return daqui;
  const { corpo } = await chamar<{ corpo: string }>('pedidos', 'ver-foto', { id });
  return new Blob([Uint8Array.from(atob(corpo), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
}
const emTexto = (b: Blob) => new Promise<string>((ok, erro) => {
  const l = new FileReader();
  l.onload = () => ok(String(l.result).split(',')[1]);
  l.onerror = () => erro(l.error);
  l.readAsDataURL(b);
});
/** Repetir não duplica: a foto tem sempre o mesmo id. */
export async function subirFotos(fotos: Foto[]) {
  for (const f of fotos) {
    const b = await lerDaqui(f.id);
    if (b) await chamar('pedidos', 'foto', { id: f.id, corpo: await emTexto(b) });
  }
}
/** Retrato de parceiro: quadrado, pequeno e sem os dados da câmera. */
export async function recortarRetrato(arquivo: File): Promise<string> {
  const img = await createImageBitmap(arquivo), lado = Math.min(img.width, img.height), tela = document.createElement('canvas');
  tela.width = tela.height = 360;
  // Um pouco acima do meio, onde costuma estar o rosto.
  tela.getContext('2d')!.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 3, lado, lado, 0, 0, 360, 360);
  img.close();
  return tela.toDataURL('image/jpeg', 0.84).split(',')[1];
}
export function apagarFotos(uris: string[]) {
  for (const u of uris) if (u.startsWith('foto:')) void usar('readwrite', (o) => o.delete(u.slice(5))).catch(() => undefined);
}
