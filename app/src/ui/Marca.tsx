import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fontes, useCores } from './tema';

/** O símbolo é um estudo e ainda precisa de aprovação. */
export function Simbolo({ altura, noClaro }: { altura: number; noClaro?: boolean }) {
  const c = useCores();
  return (
    <Svg width={altura * 0.79} height={altura} viewBox="8 0 84 106">
      <Path d="M49 4Q50 3 51 4C62 18 88 43 88 65C88 88 69 104 46 101C59 92 68 72 63 48C55 58 43 59 31 67C26 70 23 75 23 79C14 62 37 44 49 33C33 43 24 54 18 65C17 50 30 27 49 4Z" fill={noClaro ? c.simbolo : '#FFFFFF'} />
      <Path d="M13 67C17 92 40 79 56 62C55 77 46 93 31 94C19 95 10 84 13 67Z" fill="#54D6CF" />
    </Svg>
  );
}

/** Nome escrito como a empresa já usa. Sobre o palco ou, com `noClaro`, sobre a superfície. */
export function Marca({ tamanho = 20, semSimbolo, noClaro }: { tamanho?: number; semSimbolo?: boolean; noClaro?: boolean }) {
  const c = useCores();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Eco Jato" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {!semSimbolo && <Simbolo altura={tamanho * 1.4} noClaro={noClaro} />}
      <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fontes.marca, fontSize: tamanho, color: noClaro ? c.texto : c.sobrePalco, letterSpacing: 0.4 }}>
        ECO <Text style={{ color: noClaro ? c.acao : '#7FE3DD' }}>JATO</Text>
      </Text>
    </View>
  );
}
