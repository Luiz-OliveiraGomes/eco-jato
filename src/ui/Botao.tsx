import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Icone, type NomeIcone } from './Icone';
import { Pressionavel } from './Pressionavel';
import { Texto } from './Texto';
import { espaco, raio, toque, useCores, type Cores } from './tema';

type Props = {
  titulo: string;
  onPress: () => void;
  tipo?: 'principal' | 'contorno' | 'texto' | 'perigo';
  icone?: NomeIcone;
  ocupado?: boolean;
  desligado?: boolean;
  grande?: boolean;
  testID?: string;
};
export function Botao({ titulo, onPress, tipo = 'principal', icone, ocupado, desligado, grande, testID }: Props) {
  const cores = useCores();
  const parado = ocupado || desligado;
  const apagado = desligado && !ocupado;
  const corTexto: keyof Cores = apagado ? 'suave' : tipo === 'principal' ? 'sobreAcao' : tipo === 'perigo' ? 'erro' : 'acao';
  return (
    <Pressionavel
      testID={testID}
      onPress={onPress}
      disabled={parado}
      accessibilityState={{ disabled: !!parado, busy: !!ocupado }}
      accessibilityLabel={ocupado ? `${titulo}, aguarde` : titulo}
      style={[
        estilos.base,
        { minHeight: tipo === 'principal' ? (grande ? 64 : 56) : toque },
        tipo === 'principal' && { backgroundColor: apagado ? cores.linha : cores.acao },
        tipo === 'contorno' && { borderWidth: 1.5, borderColor: cores.acao },
      ]}>
      <View style={estilos.dentro}>
        {ocupado ? <ActivityIndicator color={cores[corTexto]} /> : icone && <Icone nome={icone} cor={corTexto} tamanho={22} />}
        <Texto tipo="forte" cor={corTexto} style={{ textAlign: 'center', flexShrink: 1 }}>{titulo}</Texto>
      </View>
    </Pressionavel>
  );
}
const estilos = StyleSheet.create({
  base: { borderRadius: raio.campo, justifyContent: 'center', paddingHorizontal: espaco.g, paddingVertical: espaco.p },
  dentro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espaco.p },
});

export function BotaoIcone({ icone, nome, onPress, cor = 'texto', desligado, testID }: {
  icone: NomeIcone; nome: string; onPress: () => void; cor?: keyof Cores; desligado?: boolean; testID?: string;
}) {
  return (
    <Pressionavel
      testID={testID}
      accessibilityLabel={nome}
      accessibilityState={{ disabled: !!desligado }}
      disabled={desligado}
      onPress={onPress}
      style={{ width: toque, height: toque, alignItems: 'center', justifyContent: 'center' }}>
      <View style={desligado && { opacity: 0.35 }}><Icone nome={icone} cor={cor} /></View>
    </Pressionavel>
  );
}
