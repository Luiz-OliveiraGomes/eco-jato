import { useLocalSearchParams } from 'expo-router';
import { servidor } from '@/estado/servidor';
import { useEquipe } from '@/estado/equipe';
import { ExecutarVisita } from '@/recursos/ExecutarVisita';

export default function Visita() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExecutarVisita id={id} papel="equipe" usarLoja={useEquipe} buscar={servidor.equipe.agenda} />;
}
