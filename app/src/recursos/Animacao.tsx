import { Image } from 'expo-image';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/** Feitas no Motion Canvas (pasta ../animacoes). Cada uma tem versão clara, escura e parada. */
const arquivos = {
  enviado: {
    claro: require('../../assets/animacoes/enviado-claro.webp'), escuro: require('../../assets/animacoes/enviado-escuro.webp'),
    claroParado: require('../../assets/animacoes/enviado-claro-parado.webp'), escuroParado: require('../../assets/animacoes/enviado-escuro-parado.webp'),
  },
  limpando: {
    claro: require('../../assets/animacoes/limpando-claro.webp'), escuro: require('../../assets/animacoes/limpando-escuro.webp'),
    claroParado: require('../../assets/animacoes/limpando-claro-parado.webp'), escuroParado: require('../../assets/animacoes/limpando-escuro-parado.webp'),
  },
  pressionar: {
    claro: require('../../assets/animacoes/pressionar-claro.webp'), escuro: require('../../assets/animacoes/pressionar-escuro.webp'),
    claroParado: require('../../assets/animacoes/pressionar-claro-parado.webp'), escuroParado: require('../../assets/animacoes/pressionar-escuro-parado.webp'),
  },
};

export function Animacao({ nome, largura, descricao }: { nome: keyof typeof arquivos; largura: number; descricao: string }) {
  const tema = useColorScheme() === 'dark' ? 'escuro' : 'claro';
  const parado = useReducedMotion();
  return (
    <Image
      source={arquivos[nome][parado ? (`${tema}Parado` as const) : tema]}
      style={{ width: largura, height: largura * 0.625, alignSelf: 'center' }}
      contentFit="contain"
      accessibilityLabel={descricao}
    />
  );
}
