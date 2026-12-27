import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { espaco, raio, useCores } from './tema';

/** Etiqueta de cuidado: só para a peça e seu valor. Costurada por dentro. */
export function Etiqueta({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const cores = useCores();
  return (
    <View style={[estilos.base, { backgroundColor: cores.etiqueta }, style]}>
      <View pointerEvents="none" style={[estilos.costura, { borderColor: cores.costura }]} />
      {children}
    </View>
  );
}
const estilos = StyleSheet.create({
  base: { borderRadius: raio.cartao, padding: espaco.g + 2 },
  costura: { position: 'absolute', top: 6, right: 6, bottom: 6, left: 6, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: raio.cartao - 6, opacity: 0.45 },
});
