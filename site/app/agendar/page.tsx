import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Agendar } from '~/componentes/agendar/Agendar';
import { Pagina } from '~/componentes/Pagina';

export const metadata: Metadata = { title: 'Solicitar orçamento' };
export default function P() {
  return <Suspense fallback={<Pagina titulo="O que vamos limpar?">{null}</Pagina>}><Agendar /></Suspense>;
}
