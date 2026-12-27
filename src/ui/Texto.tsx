import { Text, type TextProps } from 'react-native';
import { letras, useCores, type Cores } from './tema';

type Props = TextProps & { tipo?: keyof typeof letras; cor?: keyof Cores };
export function Texto({ tipo = 'corpo', cor = 'texto', style, ...resto }: Props) {
  const cores = useCores();
  return (
    <Text
      accessibilityRole={tipo === 'titulo' || tipo === 'secao' ? 'header' : undefined}
      {...resto}
      style={[letras[tipo], { color: cores[cor] }, style]}
    />
  );
}
