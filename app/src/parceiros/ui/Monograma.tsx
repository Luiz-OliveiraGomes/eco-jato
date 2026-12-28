import { Text, View } from 'react-native';
import { Icone, fontes, useCores } from '@/ui';

const pares = [['#54D6CF', '#CFF1EE'], ['#FFA685', '#FFE2D6'], ['#9CC2F5', '#DBE8FC'], ['#F8CC63', '#FCEDC4'], ['#F5AAC1', '#FBE0E9'], ['#B0D696', '#E2F1D7']] as const;
export const corDoParceiro = (cor: number) => pares[cor % pares.length][0];
export const iniciais = (nome: string) => nome.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');

/** Pessoa fictícia: iniciais bordadas, sem foto nem rosto inventado. */
export function Monograma({ nome, cor, lado = 52 }: { nome: string; cor: number; lado?: number }) {
  const cores = useCores();
  const [forte] = pares[cor % pares.length];
  const texto = iniciais(nome);
  return (
    <View accessible={false} style={{ width: lado, height: lado, borderRadius: lado / 2, backgroundColor: forte, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', top: lado * 0.07, left: lado * 0.07, right: lado * 0.07, bottom: lado * 0.07, borderRadius: lado / 2, borderWidth: lado > 60 ? 2 : 1.25, borderStyle: 'dashed', borderColor: '#09292B', opacity: 0.5 }} />
      {texto ? <Text allowFontScaling={false} style={{ fontFamily: fontes.marca, fontSize: lado * 0.34, lineHeight: lado * 0.44, color: '#09292B' }}>{texto}</Text> : <Icone nome="account-outline" cor={cores.fundo === '#09292B' ? 'fundo' : 'texto'} tamanho={lado * 0.5} />}
    </View>
  );
}
