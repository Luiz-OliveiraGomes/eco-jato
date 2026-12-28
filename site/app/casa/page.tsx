import type { Metadata } from 'next';
import { Casa } from '~/componentes/Casa';

export const metadata: Metadata = { title: 'Minha casa' };
export default function P() { return <Casa />; }
