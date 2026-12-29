import type { Metadata, Viewport } from 'next';
import { Urbanist } from 'next/font/google';
import type { ReactNode } from 'react';
import { Ligar } from '~/estado/pronto';
import './globals.css';
import './fluxo.css';

const fonte = Urbanist({ subsets: ['latin'], variable: '--fonte', display: 'swap' });
export const metadata: Metadata = {
  title: { default: 'Eco Jato, limpeza de estofados em Natal', template: '%s | Eco Jato' },
  description: 'Agende pelo site a limpeza do seu sofá, colchão, poltrona, tapete e bancos do carro, em casa. Natal, Parnamirim, São Gonçalo do Amarante e Extremoz.',
};
export const viewport: Viewport = { themeColor: '#ecebf0', viewportFit: 'cover' };

export default function Raiz({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={fonte.variable}>
      <body>
        <a className="pular" href="#conteudo">Pular para o conteúdo</a>
        <Ligar />
        {children}
      </body>
    </html>
  );
}
