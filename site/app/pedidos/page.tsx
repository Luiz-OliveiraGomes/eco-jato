import type { Metadata } from 'next';
import { Pedidos } from '~/componentes/pedidos/Pedidos';

export const metadata: Metadata = { title: 'Pedidos' };
export default function P() { return <Pedidos />; }
