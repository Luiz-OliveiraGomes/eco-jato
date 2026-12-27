import { useColorScheme } from 'react-native';

const claro = {
  fundo: '#F8F5EF', superficie: '#FFFFFF', texto: '#09292B', suave: '#4A6163', borda: '#7A8E8F', linha: '#DDD8CC',
  acao: '#007678', sobreAcao: '#FFFFFF', destaque: '#54D6CF', sobreDestaque: '#09292B',
  etiqueta: '#EDE4D5', costura: '#007678', escolha: '#DDF3F1',
  certo: '#2F6B2F', fundoCerto: '#E4F1E2', atencao: '#7A4B00', fundoAtencao: '#FBEFD5', erro: '#A32A2A', fundoErro: '#FBE6E3',
  estofado: '#54D6CF', estofadoSombra: '#2FB0AD', traco: '#09292B', mancha: '#7A4B00',
};
export type Cores = typeof claro;
const escuro: Cores = {
  fundo: '#09292B', superficie: '#123A3D', texto: '#F1F6F5', suave: '#A9C4C4', borda: '#7FA0A1', linha: '#24494B',
  acao: '#54D6CF', sobreAcao: '#09292B', destaque: '#54D6CF', sobreDestaque: '#09292B',
  etiqueta: '#184548', costura: '#54D6CF', escolha: '#1F5659',
  certo: '#9AD69A', fundoCerto: '#17403A', atencao: '#F2C98A', fundoAtencao: '#3B3A24', erro: '#FFB3AD', fundoErro: '#48302F',
  estofado: '#54D6CF', estofadoSombra: '#2FB0AD', traco: '#F1F6F5', mancha: '#F2C98A',
};

export function useCores(): Cores {
  return useColorScheme() === 'dark' ? escuro : claro;
}

export const espaco = { mini: 4, p: 8, m: 12, g: 16, gg: 24, xg: 32, xxg: 48 } as const;
export const margem = 20;
export const raio = { campo: 12, cartao: 16 } as const;
export const toque = 48;

export const fontes = {
  marca: 'BricolageGrotesque_700Bold',
  marcaMedia: 'BricolageGrotesque_600SemiBold',
  corpo: 'Figtree_400Regular',
  corpoMedio: 'Figtree_600SemiBold',
} as const;

export const letras = {
  titulo: { fontFamily: fontes.marca, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  secao: { fontFamily: fontes.marcaMedia, fontSize: 20, lineHeight: 26 },
  corpo: { fontFamily: fontes.corpo, fontSize: 16, lineHeight: 24 },
  forte: { fontFamily: fontes.corpoMedio, fontSize: 16, lineHeight: 24 },
  apoio: { fontFamily: fontes.corpo, fontSize: 14, lineHeight: 20 },
  apoioForte: { fontFamily: fontes.corpoMedio, fontSize: 14, lineHeight: 20 },
} as const;
