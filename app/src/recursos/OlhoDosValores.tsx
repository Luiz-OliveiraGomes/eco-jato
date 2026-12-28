import { alternarValores, useDinheiro } from '@/estado/dinheiro';
import { BotaoIcone, type Cores } from '@/ui';

export function OlhoDosValores({ cor = 'suave' }: { cor?: keyof Cores }) {
  const ocultar = useDinheiro((s) => s.ocultar);
  return <BotaoIcone testID="olho" icone={ocultar ? 'eye-off-outline' : 'eye-outline'} nome={ocultar ? 'Mostrar valores' : 'Ocultar valores'} cor={cor} onPress={alternarValores} />;
}
