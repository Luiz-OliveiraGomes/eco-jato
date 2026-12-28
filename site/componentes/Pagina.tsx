import type { ReactNode } from 'react';
import { Rodape } from './Rodape';
import { Topo } from './Topo';

export function Pagina({ titulo, apoio, ao_lado, children, classe = '' }: { titulo: string; apoio?: ReactNode; ao_lado?: ReactNode; children: ReactNode; classe?: string }) {
  return (
    <>
      <div className={`moldura pagina ${classe}`}>
        <Topo />
        <main id="conteudo">
          <div className="pagina-titulo"><div><h1>{titulo}</h1>{apoio && <p>{apoio}</p>}</div>{ao_lado}</div>
          {children}
        </main>
      </div>
      <Rodape />
    </>
  );
}
