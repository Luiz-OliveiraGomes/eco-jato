import type { Metadata } from 'next';
import { Gestao } from '~/componentes/gestao/Gestao';
import './gestao.css';

export const metadata: Metadata = { title: 'Gestão', robots: { index: false, follow: false } };
export default function P() {
  return <Gestao />;
}
