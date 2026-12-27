import { useWindowDimensions, View } from 'react-native';
import { catalogo } from '@/dominio/catalogo';
import type { TipoPeca } from '@/dominio/tipos';
import { DesenhoPeca, Pressionavel, Texto, espaco, margem, raio, useCores } from '@/ui';
import { montarPeca } from './pedir';

function Bloco({ tipo, forma }: { tipo: TipoPeca; forma: 'largo' | 'alto' | 'fino' }) {
  const cores = useCores();
  const { width, height, fontScale } = useWindowDimensions();
  const alta = height > 820;
  const util = Math.min(width, 640) - margem * 2;
  const metade = (util - espaco.m) / 2;
  const largo = forma === 'largo';
  const letraGrande = fontScale > 1.25;
  return (
    <Pressionavel
      testID={`peca-${tipo}`}
      vibrar
      onPress={() => montarPeca(tipo)}
      accessibilityLabel={`Limpar ${catalogo[tipo].nome.toLowerCase()}`}
      style={{
        width: largo ? util : metade,
        minHeight: largo ? (alta ? 164 : 120) : forma === 'alto' ? (alta ? 144 : 116) : alta ? 76 : 64,
        borderRadius: raio.cartao,
        backgroundColor: largo ? cores.etiqueta : cores.superficie,
        borderWidth: largo ? 0 : 1,
        borderColor: cores.linha,
        padding: forma === 'fino' ? espaco.p : espaco.m,
        flexDirection: forma === 'alto' || (forma === 'fino' && letraGrande) ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: espaco.p,
      }}>
      {!largo && <DesenhoPeca peca={{ tipo, opcoes: {} }} largura={forma === 'alto' ? (alta ? 124 : 100) : 46} />}
      <Texto tipo={largo ? 'secao' : 'forte'} style={[{ flexShrink: 1 }, forma === 'fino' && !letraGrande && { flex: 1, fontSize: 15, lineHeight: 19, letterSpacing: -0.1 }, letraGrande && !largo && { textAlign: 'center' }, largo && { marginLeft: espaco.p }]}>
        {catalogo[tipo].nome}
      </Texto>
      {largo && <DesenhoPeca peca={{ tipo, opcoes: {} }} largura={Math.min(alta ? 220 : 180, util * (alta ? 0.62 : 0.54))} />}
    </Pressionavel>
  );
}

export function GradePecas() {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m }}>
      <Bloco tipo="sofa" forma="largo" />
      <Bloco tipo="colchao" forma="alto" />
      <Bloco tipo="poltrona" forma="alto" />
      <Bloco tipo="tapete" forma="fino" />
      <Bloco tipo="banco" forma="fino" />
      <Bloco tipo="cadeirinha" forma="fino" />
      <Bloco tipo="outro" forma="fino" />
    </View>
  );
}
