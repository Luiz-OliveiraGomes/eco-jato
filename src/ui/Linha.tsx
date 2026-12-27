import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Icone, type NomeIcone } from './Icone';
import { Pressionavel } from './Pressionavel';
import { Texto } from './Texto';
import { espaco, raio, sombra, useCores } from './tema';

/** Linha de lista tocável, com ícone, texto e destino. */
export function Linha({ icone, titulo, apoio, onPress, direita, testID }: {
  icone?: NomeIcone; titulo: string; apoio?: string; onPress?: () => void; direita?: ReactNode; testID?: string;
}) {
  const cores = useCores();
  const conteudo = (
    <>
      {icone && (
        <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.escolha }}>
          <Icone nome={icone} cor="acao" tamanho={22} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Texto tipo="forte">{titulo}</Texto>
        {apoio && <Texto tipo="apoio" cor="suave">{apoio}</Texto>}
      </View>
      {direita ?? (onPress && <Icone nome="chevron-right" cor="suave" />)}
    </>
  );
  const estilo = { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 60, paddingVertical: espaco.p + 2 } as const;
  return onPress ? (
    <Pressionavel testID={testID} onPress={onPress} accessibilityLabel={apoio ? `${titulo}. ${apoio}` : titulo} style={estilo}>{conteudo}</Pressionavel>
  ) : (
    <View style={estilo}>{conteudo}</View>
  );
}

export function Cartao({ children }: { children: ReactNode }) {
  const cores = useCores();
  return (
    <View style={{ backgroundColor: cores.superficie, borderRadius: raio.cartao, boxShadow: sombra, paddingHorizontal: espaco.g, paddingVertical: espaco.mini }}>
      {children}
    </View>
  );
}
export function Divisor() {
  const cores = useCores();
  return <View style={{ height: 1, backgroundColor: cores.linha }} />;
}
