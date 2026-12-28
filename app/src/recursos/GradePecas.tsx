import { useWindowDimensions, View } from 'react-native';
import { catalogo } from '@/dominio/catalogo';
import type { TipoPeca } from '@/dominio/tipos';
import { DesenhoPeca, Entra, Pressionavel, Texto, espaco, margem, raio, useCorDaPeca } from '@/ui';
import { montarPeca } from './pedir';

const fileiras: TipoPeca[][] = [['sofa', 'colchao'], ['poltrona', 'tapete', 'banco'], ['cadeirinha', 'outro']];

export function GradePecas() {
  const cor = useCorDaPeca();
  const { width, fontScale } = useWindowDimensions();
  const util = Math.min(width, 640) - margem * 2;
  // Com letra grande, três por linha não cabem: tudo passa a dois.
  const linhas: TipoPeca[][] = fontScale > 1.25 ? [['sofa', 'colchao'], ['poltrona', 'tapete'], ['banco', 'cadeirinha'], ['outro']] : fileiras;
  return (
    <View style={{ gap: espaco.m }}>
      {linhas.map((fileira, f) => (
        <Entra key={fileira.join()} ordem={f + 1} style={{ flexDirection: 'row', gap: espaco.m }}>
          {fileira.map((tipo) => {
            const deitado = f === linhas.length - 1;
            const largura = (util - espaco.m * (fileira.length - 1)) / fileira.length;
            return (
              <Pressionavel
                key={tipo}
                testID={`peca-${tipo}`}
                vibrar
                onPress={() => montarPeca(tipo)}
                accessibilityLabel={`Limpar ${catalogo[tipo].nome.toLowerCase()}`}
                style={{
                  flex: 1, borderRadius: raio.cartao, backgroundColor: cor(tipo).fundo, padding: espaco.m, gap: espaco.p,
                  flexDirection: deitado ? 'row' : 'column', alignItems: 'center', justifyContent: deitado ? 'flex-start' : 'space-between',
                  minHeight: deitado ? 76 : f === 0 ? 142 : 124,
                }}>
                <View style={{ flexGrow: deitado ? 0 : 1, justifyContent: 'center' }}>
                  <DesenhoPeca peca={{ tipo, opcoes: {} }} largura={deitado ? 58 : Math.min(largura - 20, 150)} />
                </View>
                <Texto tipo={f === 0 ? 'secao' : 'apoioForte'} style={{ textAlign: deitado ? 'left' : 'center', flexShrink: 1 }}>{catalogo[tipo].nome}</Texto>
              </Pressionavel>
            );
          })}
        </Entra>
      ))}
    </View>
  );
}
