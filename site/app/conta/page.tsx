import type { Metadata } from 'next';
import { Conta } from '~/componentes/Conta';

export const metadata: Metadata = { title: 'Sua conta' };
export default function P() { return <Conta />; }
