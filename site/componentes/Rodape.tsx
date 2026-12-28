import Link from 'next/link';
export const Rodape = () => (
  <footer className="rodape">
    <p>Eco Jato, limpeza de estofados. Natal, RN</p>
    <nav aria-label="Rodapé"><Link href="/pedidos">Pedidos</Link><Link href="/sos">SOS Mancha</Link><Link href="/privacidade">Privacidade</Link></nav>
  </footer>
);
