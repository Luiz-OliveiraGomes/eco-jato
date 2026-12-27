import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Texto } from './Texto';
import { espaco, raio, sombra, useCores, type Cores } from './tema';

/** O pedido como um bilhete: faixa com o número, corpo e canhoto destacável. */
export function Bilhete({ faixa, faixaDireita, children, canhoto, atras = 'fundo' }: {
  faixa?: string; faixaDireita?: string; children: ReactNode; canhoto?: ReactNode; atras?: keyof Cores;
}) {
  const cores = useCores();
  const furo = (lado: 'left' | 'right') => (
    <View style={{ position: 'absolute', [lado]: -11, top: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: cores[atras] }} />
  );
  return (
    <View style={{ backgroundColor: cores.superficie, borderRadius: raio.cartao, boxShadow: atras === 'fundo' ? sombra : undefined }}>
      {faixa && (
        <View style={{ backgroundColor: atras === 'palco' ? cores.acao : cores.palco, borderTopLeftRadius: raio.cartao, borderTopRightRadius: raio.cartao, paddingHorizontal: espaco.g + 2, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', gap: espaco.m }}>
          <Texto tipo="apoioForte" cor={atras === 'palco' ? 'sobreAcao' : 'sobrePalco'}>{faixa}</Texto>
          {faixaDireita && <Texto tipo="apoio" cor={atras === 'palco' ? 'sobreAcao' : 'palcoSuave'}>{faixaDireita}</Texto>}
        </View>
      )}
      <View style={{ padding: espaco.g + 2, paddingBottom: canhoto ? espaco.p : espaco.g + 2, gap: espaco.m }}>{children}</View>
      {canhoto && (
        <>
          <View style={{ height: 22, justifyContent: 'center' }}>
            {furo('left')}{furo('right')}
            <View style={{ marginHorizontal: 20, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: cores.borda, opacity: 0.6 }} />
          </View>
          <View style={{ padding: espaco.g + 2, paddingTop: espaco.p }}>{canhoto}</View>
        </>
      )}
    </View>
  );
}
