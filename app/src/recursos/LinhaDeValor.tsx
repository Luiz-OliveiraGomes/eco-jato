import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Texto, espaco, type Cores } from '@/ui';

/** Nome de um lado, valor do outro. O leitor de tela ouve os dois juntos. */
export function LinhaDeValor({ nome, valor, apoio, forte, cor, direita }: { nome: string; valor: string; apoio?: string; forte?: boolean; cor?: keyof Cores; direita?: ReactNode }) {
  return (
    <View accessible accessibilityLabel={`${nome}: ${valor}${apoio ? `. ${apoio}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 48, paddingVertical: espaco.p }}>
      <View style={{ flex: 1 }}><Texto tipo={forte ? 'forte' : 'corpo'}>{nome}</Texto>{apoio && <Texto tipo="apoio" cor="suave">{apoio}</Texto>}</View>
      <Texto tipo={forte ? 'secao' : 'forte'} cor={cor} style={{ flexShrink: 1, textAlign: 'right' }}>{valor}</Texto>
      {direita}
    </View>
  );
}
