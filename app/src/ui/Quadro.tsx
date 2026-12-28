import { View } from 'react-native';
import type { Peca } from '@/dominio/tipos';
import { DesenhoPeca } from './DesenhoPeca';
import { useCorDaPeca } from './tema';

/** A peça sobre a cor do seu tipo. Identifica o pedido de relance. */
export function Quadro({ peca, lado }: { peca: Pick<Peca, 'tipo' | 'opcoes'> & { sinais?: Peca['sinais'] }; lado: number }) {
  const { fundo } = useCorDaPeca()(peca.tipo);
  return (
    <View style={{ width: lado, height: lado, borderRadius: lado * 0.26, backgroundColor: fundo, alignItems: 'center', justifyContent: 'center' }}>
      <DesenhoPeca peca={peca} largura={lado * 0.86} />
    </View>
  );
}
