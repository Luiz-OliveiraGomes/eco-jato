import { useState, type Ref } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { Texto } from './Texto';
import { espaco, fontes, raio, useCores } from './tema';

type Props = Omit<TextInputProps, 'style'> & { rotulo: string; erro?: string; flex?: number; grande?: boolean; /** Fundo cinza, sem contorno até receber o toque. */ cheio?: boolean; ref?: Ref<TextInputInstance> };

/** O espaço do erro já existe: a tela não pula quando ele aparece. */
export function Campo({ rotulo, erro, flex, grande, cheio, multiline, onFocus, onBlur, ref, ...resto }: Props) {
  const cores = useCores();
  const [foco, setFoco] = useState(false);
  return (
    <View style={flex ? { flex } : undefined}>
      <Texto tipo="forte" style={{ marginBottom: 6 }}>{rotulo}</Texto>
      <TextInput
        ref={ref}
        accessibilityLabel={erro ? `${rotulo}. ${erro}` : rotulo}
        multiline={multiline}
        placeholderTextColor={cores.suave}
        selectionColor={cores.acao}
        {...resto}
        onFocus={(e) => { setFoco(true); onFocus?.(e); }}
        onBlur={(e) => { setFoco(false); onBlur?.(e); }}
        style={{
          minHeight: multiline ? 88 : cheio ? 64 : 56, borderRadius: raio.campo, borderWidth: 1.5, paddingHorizontal: espaco.g - 2, paddingVertical: espaco.m,
          borderColor: erro ? cores.erro : foco ? cores.acao : cheio ? cores.fundo : cores.borda, backgroundColor: cheio ? cores.fundo : cores.superficie, color: cores.texto,
          fontFamily: grande ? fontes.marcaMedia : fontes.corpo, fontSize: grande ? 24 : 16, textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
      <Texto tipo="apoio" cor="erro" accessibilityLiveRegion="polite" style={{ minHeight: 20, marginTop: 2 }}>{erro ?? ''}</Texto>
    </View>
  );
}
