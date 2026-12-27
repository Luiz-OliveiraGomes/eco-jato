import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { formatarCelular, soNumeros } from '@/dominio/area';
import { validarContato } from '@/dominio/rascunho';
import type { Contato, Endereco } from '@/dominio/tipos';
import { useRascunho } from '@/estado/rascunho';
import { SeloDemo } from '@/recursos/SeloDemo';
import { avancar, passos } from '@/recursos/pedir';
import { Aviso, Botao, Campo, Tela, espaco } from '@/ui';

export default function QuemRecebe() {
  const de = useLocalSearchParams<{ de?: string }>().de;
  const { rascunho, alterar } = useRascunho();
  const { contato, endereco } = rascunho;
  const [cobrar, setCobrar] = useState(false);
  const celular = useRef<TextInputInstance>(null);
  const rua = useRef<TextInputInstance>(null);
  const erros = cobrar ? validarContato(contato, endereco) : {};
  const c = (m: Partial<Contato>) => alterar((r) => ({ ...r, contato: { ...r.contato, ...m } }));
  const e = (m: Partial<Endereco>) => alterar((r) => ({ ...r, endereco: { ...r.endereco, ...m } }));
  const seguir = () => {
    setCobrar(true);
    if (Object.keys(validarContato(contato, endereco)).length) return;
    if (de === 'conta') router.back();
    else avancar(de === 'revisao', 'revisao');
  };
  return (
    <Tela
      voltar
      direita={<SeloDemo curto />}
      passo={de === 'conta' ? undefined : { atual: passos.contato, total: passos.total }}
      titulo="Quem recebe?"
      rodape={<Botao testID="continuar-contato" titulo={de === 'conta' ? 'Salvar' : de === 'revisao' ? 'Voltar à revisão' : 'Continuar'} onPress={seguir} />}>
      <Aviso
        tom="atencao" icone="flask-outline" texto="Use dados inventados. Nenhum código será enviado."
        acao={{
          titulo: 'Preencher exemplo',
          onPress: () => {
            c({ nome: 'Cliente Exemplo', celular: '84900000000' });
            // Rua e bairro achados pelo CEP ficam.
            e({ rua: endereco.rua || 'Rua de Exemplo', numero: endereco.numero || '100', bairro: endereco.bairro || 'Bairro Exemplo' });
          },
        }}
      />
      <View style={{ gap: espaco.mini }}>
        <Campo testID="nome" rotulo="Nome" value={contato.nome} onChangeText={(nome) => c({ nome })} erro={erros.nome} autoComplete="name" autoCapitalize="words" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => celular.current?.focus()} maxLength={80} />
        <Campo testID="celular" ref={celular} rotulo="Celular" value={formatarCelular(contato.celular)} onChangeText={(t) => c({ celular: soNumeros(t, 11) })} erro={erros.celular} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
        <Campo testID="rua" ref={rua} rotulo="Rua" value={endereco.rua} onChangeText={(t) => e({ rua: t })} erro={erros.rua} autoComplete="street-address" maxLength={120} />
        <View style={{ flexDirection: 'row', gap: espaco.m }}>
          <Campo testID="numero" flex={2} rotulo="Número" value={endereco.numero} onChangeText={(numero) => e({ numero })} erro={erros.numero} maxLength={10} />
          <Campo flex={3} rotulo="Complemento" value={endereco.complemento} onChangeText={(complemento) => e({ complemento })} placeholder="Opcional" maxLength={60} />
        </View>
        <Campo rotulo="Bairro" value={endereco.bairro} onChangeText={(bairro) => e({ bairro })} maxLength={60} placeholder="Opcional" />
      </View>
    </Tela>
  );
}
