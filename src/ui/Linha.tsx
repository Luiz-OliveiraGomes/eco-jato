import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Icone, type NomeIcone } from './Icone';
import { Pressionavel } from './Pressionavel';
import { Texto } from './Texto';
import { espaco, raio, useCores } from './tema';

/** Linha de lista tocável, com ícone, texto e destino. */
export function Linha({ icone, titulo, apoio, onPress, direita, testID }: {
  icone?: NomeIcone; titulo: string; apoio?: string; onPress?: () => void; direita?: ReactNode; testID?: string;
}) {
  const conteudo = (
    <>
      {icone && <Icone nome={icone} cor="acao" />}
      <View style={{ flex: 1 }}>
        <Texto tipo="forte">{titulo}</Texto>
        {apoio && <Texto tipo="apoio" cor="suave">{apoio}</Texto>}
      </View>
      {direita ?? (onPress && <Icone nome="chevron-right" cor="suave" />)}
    </>
  );
  const estilo = { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 56, paddingVertical: espaco.p } as const;
  return onPress ? (
    <Pressionavel testID={testID} onPress={onPress} accessibilityLabel={apoio ? `${titulo}. ${apoio}` : titulo} style={estilo}>{conteudo}</Pressionavel>
  ) : (
    <View style={estilo}>{conteudo}</View>
  );
}

export function Cartao({ children }: { children: ReactNode }) {
  const cores = useCores();
  return (
    <View style={{ backgroundColor: cores.superficie, borderRadius: raio.cartao, borderWidth: 1, borderColor: cores.linha, paddingHorizontal: espaco.g, paddingVertical: espaco.mini }}>
      {children}
    </View>
  );
}
export function Divisor() {
  const cores = useCores();
  return <View style={{ height: 1, backgroundColor: cores.linha }} />;
}
