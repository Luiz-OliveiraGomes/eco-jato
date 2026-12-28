import { useColorScheme } from 'react-native';
import type { TipoPeca } from '@/dominio/tipos';

const claro = {
  fundo: '#F3F8F7', superficie: '#FFFFFF', texto: '#09292B', suave: '#4A6163', borda: '#7A8E8F', linha: '#D8E4E2',
  palco: '#00565A', sobrePalco: '#FFFFFF', palcoSuave: '#BFE6E3', bolha: '#7FE3DD',
  acao: '#007678', sobreAcao: '#FFFFFF', destaque: '#54D6CF', sobreDestaque: '#09292B',
  etiqueta: '#EDE4D5', costura: '#007678', escolha: '#DDF3F1',
  certo: '#2F6B2F', fundoCerto: '#E4F1E2', atencao: '#7A4B00', fundoAtencao: '#FBEFD5', erro: '#A32A2A', fundoErro: '#FBE6E3',
  estofado: '#54D6CF', estofadoSombra: '#2FB0AD', traco: '#09292B', mancha: '#7A4B00',
  tinta: '#0B0C0E', sobreTinta: '#FFFFFF', simbolo: '#00565A',
};
export type Cores = typeof claro;
const escuro: Cores = {
  fundo: '#09292B', superficie: '#123A3D', texto: '#F1F6F5', suave: '#A9C4C4', borda: '#7FA0A1', linha: '#24494B',
  palco: '#0E4F52', sobrePalco: '#F1F6F5', palcoSuave: '#B4D6D4', bolha: '#54D6CF',
  acao: '#54D6CF', sobreAcao: '#09292B', destaque: '#54D6CF', sobreDestaque: '#09292B',
  etiqueta: '#184548', costura: '#54D6CF', escolha: '#1F5659',
  certo: '#9AD69A', fundoCerto: '#17403A', atencao: '#F2C98A', fundoAtencao: '#3B3A24', erro: '#FFB3AD', fundoErro: '#48302F',
  estofado: '#54D6CF', estofadoSombra: '#2FB0AD', traco: '#F1F6F5', mancha: '#F2C98A',
  tinta: '#F1F6F5', sobreTinta: '#09292B', simbolo: '#FFFFFF',
};

export function useCores(): Cores {
  return useColorScheme() === 'dark' ? escuro : claro;
}

/** Cada tipo de peça tem a sua cor, do início ao relatório. `a` é a parte clara do desenho, `b` a sombra. */
type CorDaPeca = { fundo: string; a: string; b: string };
const pecasClaro: Record<TipoPeca, CorDaPeca> = {
  sofa: { fundo: '#CFF1EE', a: '#54D6CF', b: '#2FB0AD' },
  colchao: { fundo: '#DBE8FC', a: '#9CC2F5', b: '#6496DD' },
  poltrona: { fundo: '#FFE2D6', a: '#FFA685', b: '#E77C55' },
  tapete: { fundo: '#FCEDC4', a: '#F8CC63', b: '#DE9F33' },
  banco: { fundo: '#E3E8F0', a: '#B3C0CF', b: '#7F92A9' },
  cadeirinha: { fundo: '#FBE0E9', a: '#F5AAC1', b: '#D97799' },
  cadeira: { fundo: '#EFE6DA', a: '#D8BD97', b: '#B08D60' },
  puff: { fundo: '#EAE3FA', a: '#BBA6EC', b: '#9279CF' },
  outro: { fundo: '#E2F1D7', a: '#B0D696', b: '#7DB060' },
};
const fundosEscuros: Record<TipoPeca, string> = {
  sofa: '#17504F', colchao: '#223F5F', poltrona: '#573A30', tapete: '#4F4424', banco: '#33424F', cadeirinha: '#54333F', cadeira: '#4A3D2C', puff: '#3D3460', outro: '#33502F',
};
export function useCorDaPeca(): (tipo: TipoPeca) => CorDaPeca {
  const escuroLigado = useColorScheme() === 'dark';
  return (tipo) => (escuroLigado ? { ...pecasClaro[tipo], fundo: fundosEscuros[tipo] } : pecasClaro[tipo]);
}

export const espaco = { mini: 4, p: 8, m: 12, g: 16, gg: 24, xg: 32, xxg: 48 } as const;
export const margem = 20;
export const raio = { campo: 14, cartao: 22, folha: 28 } as const;
export const toque = 48;
export const alturaBarra = 64;
export const sombra = '0px 6px 20px rgba(9, 41, 43, 0.09)';

export const fontes = {
  marca: 'BricolageGrotesque_700Bold',
  marcaMedia: 'BricolageGrotesque_600SemiBold',
  corpo: 'Figtree_400Regular',
  corpoMedio: 'Figtree_600SemiBold',
} as const;

export const letras = {
  titulo: { fontFamily: fontes.marca, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  secao: { fontFamily: fontes.marcaMedia, fontSize: 20, lineHeight: 26 },
  corpo: { fontFamily: fontes.corpo, fontSize: 16, lineHeight: 24 },
  forte: { fontFamily: fontes.corpoMedio, fontSize: 16, lineHeight: 24 },
  apoio: { fontFamily: fontes.corpo, fontSize: 14, lineHeight: 20 },
  apoioForte: { fontFamily: fontes.corpoMedio, fontSize: 14, lineHeight: 20 },
} as const;
