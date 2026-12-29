import Link from 'next/link';
import { comboCamaSofa as combo } from '@/dominio/combos';
import { curto } from '@/dominio/precos';
import { Icone } from '../Icone';

const pedir = '/agendar?combo=cama-sofa';
const Fotos = () => (
  <span className="combo-fotos" aria-hidden>
    <img src="/pecas/colchao.webp" alt="" width={900} height={900} /><img src="/pecas/sofa-limpo.webp" alt="" width={1500} height={1000} />
  </span>
);
const Preco = () => <span className="combo-preco"><s><span className="so-leitor">De </span>{curto(combo.de)}</s><b><span className="so-leitor">por </span>{curto(combo.por)}</b></span>;

/** A sugestão que aparece logo na abertura. */
export const Oferta = () => (
  <Link href={pedir} className="oferta">
    <span className="oferta-texto"><span>Combo cama de casal + sofá de 2 lugares</span><Preco /></span>
    <Fotos />
    <span className="redondo gira"><Icone nome="seta" /></span>
  </Link>
);
