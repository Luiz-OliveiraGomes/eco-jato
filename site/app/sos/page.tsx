import type { Metadata } from 'next';
import { Sos } from '~/componentes/Sos';

export const metadata: Metadata = { title: 'SOS Mancha' };
export default function P() { return <Sos />; }
