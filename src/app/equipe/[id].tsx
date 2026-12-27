import { useLocalSearchParams } from 'expo-router';
import { servidor } from '@/estado/demo';
import { useEquipe } from '@/estado/equipe';
import { ExecutarVisita } from '@/recursos/ExecutarVisita';

export default function Visita() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExecutarVisita id={id} usarLoja={useEquipe} buscar={servidor.equipe.agenda} />;
}
