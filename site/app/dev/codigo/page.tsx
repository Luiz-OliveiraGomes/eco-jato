import { notFound } from 'next/navigation';

const Codigo = process.env.NODE_ENV === 'development' ? require('~/dev/Codigo').Codigo : null;

/** Faz o papel da mensagem de texto enquanto a empresa não contrata o envio. Não existe no site publicado. */
export default function Pagina() {
  if (!Codigo) notFound();
  return <Codigo />;
}
