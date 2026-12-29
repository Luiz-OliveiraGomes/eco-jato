'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSessao } from '~/estado/sessao';
import { Icone, Simbolo, type NomeIcone } from './Icone';

const paginas: { para: string; nome: string; icone: NomeIcone; curto?: string }[] = [
  { para: '/', nome: 'Início', icone: 'sofa' }, { para: '/agendar', nome: 'Orçamento', icone: 'agenda' }, { para: '/pedidos', nome: 'Pedidos', icone: 'pedidos' },
  { para: '/casa', nome: 'Minha casa', curto: 'Casa', icone: 'casa' }, { para: '/sos', nome: 'SOS Mancha', curto: 'SOS', icone: 'gota' },
];
const nesta = (onde: string, para: string) => (para === '/' ? onde === '/' : onde.startsWith(para));

export function Topo() {
  const onde = usePathname();
  const conta = useSessao((s) => s.conta);
  return (
    <header className="topo">
      <Link href="/" className="marca" aria-label="Eco Jato, página inicial"><Simbolo /><span>Eco Jato</span></Link>
      <nav className="menu" aria-label="Páginas">
        {paginas.map((p) => (
          <Link key={p.para} href={p.para} aria-current={nesta(onde, p.para) ? 'page' : undefined} data-principal={p.para === '/agendar' || undefined}>
            <Icone nome={p.icone} tamanho={20} /><span className="nome">{p.nome}</span><span className="curto">{p.curto ?? p.nome}</span>
          </Link>
        ))}
      </nav>
      <Link href={conta ? '/conta' : '/entrar'} className="pessoa">
        <Icone nome="pessoa" tamanho={20} /><span>{conta ? conta.nome.split(' ')[0] : 'Entrar'}</span>
      </Link>
    </header>
  );
}
