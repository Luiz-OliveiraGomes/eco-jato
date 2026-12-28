import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Pedido } from '~/componentes/pedidos/Pedido';

export const metadata: Metadata = { title: 'Pedido', robots: { index: false } };
/** O site publicado é feito de páginas prontas: o número do pedido vai em `?id=`. */
export default function P() {
  return <Suspense><Pedido /></Suspense>;
}
