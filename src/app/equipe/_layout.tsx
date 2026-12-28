import { useEquipe } from '@/estado/equipe';
import { useVinculos } from '@/estado/sessao';
import { FolhaDeConclusao } from '@/recursos/FolhaDeConclusao';
import { Pilha } from '@/recursos/Pilha';
import { Restrito } from '@/recursos/Restrito';

export default function Area() {
  return <Restrito pode={useVinculos().equipe}><Pilha /><FolhaDeConclusao papel="equipe" usarLoja={useEquipe} /></Restrito>;
}
