import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Pedido } from '~/componentes/pedidos/Pedido';

export const metadata: Metadata = { title: 'Pedido', robots: { index: false } };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense><Pedido id={(await params).id} /></Suspense>;
}
