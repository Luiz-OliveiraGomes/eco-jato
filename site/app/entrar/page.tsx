import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Entrar } from '~/componentes/Entrar';
import './entrar.css';

export const metadata: Metadata = { title: 'Entrar' };
export default function Pagina() {
  return <Suspense><Entrar /></Suspense>;
}
