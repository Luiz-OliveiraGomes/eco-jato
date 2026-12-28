import { notFound } from 'next/navigation';
import { Codigo } from '~/dev/Codigo';

/** Faz o papel da mensagem de texto enquanto a empresa não contrata o envio. Não existe no site publicado. */
export default function Pagina() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Codigo />;
}
