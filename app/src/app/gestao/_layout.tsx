import { useVinculos } from '@/estado/sessao';
import { Pilha } from '@/recursos/Pilha';
import { Restrito } from '@/recursos/Restrito';

export default function Area() {
  return <Restrito pode={useVinculos().gestao}><Pilha /></Restrito>;
}
