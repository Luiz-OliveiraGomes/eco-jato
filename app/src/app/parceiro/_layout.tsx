import { useSegments } from 'expo-router';
import { useSessao, useVinculos } from '@/estado/sessao';
import { useVisitas } from '@/parceiros/estado/mundo';
import { FolhaDeConclusao } from '@/recursos/FolhaDeConclusao';
import { Pilha } from '@/recursos/Pilha';
import { Restrito } from '@/recursos/Restrito';

/** O cadastro abre para qualquer conta; o resto, só para quem já tem um. */
export default function Area() {
  const noCadastro = (useSegments() as string[])[1] === 'cadastro';
  const temConta = useSessao((s) => !!s.conta);
  const { parceiroId } = useVinculos();
  return <Restrito pode={!!parceiroId || (noCadastro && temConta)}><Pilha />{!!parceiroId && <FolhaDeConclusao papel="parceiro" usarLoja={useVisitas} />}</Restrito>;
}
