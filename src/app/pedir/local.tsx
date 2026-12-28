import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard } from 'react-native';
import { consultarCep, formatarCep, trocarCep } from '@/dominio/area';
import { useRascunho } from '@/estado/rascunho';
import { EnderecoDoCep } from '@/recursos/EnderecoDoCep';
import { avancar, passos } from '@/recursos/pedir';
import { Aviso, Botao, Campo, Tela } from '@/ui';

export default function Local() {
  const daRevisao = useLocalSearchParams<{ de?: string }>().de === 'revisao';
  const { rascunho, alterar } = useRascunho();
  const area = consultarCep(rascunho.endereco.cep);
  const podeSeguir = area.estado === 'atende' || area.estado === 'confirmar';

  const seguir = () => {
    // CEP trocado na revisão deixa rua ou número em branco: completa antes de voltar.
    if (daRevisao && !(rascunho.endereco.rua && rascunho.endereco.numero)) router.replace('/pedir/contato?de=revisao');
    else avancar(daRevisao, 'fotos');
  };

  return (
    <Tela
      voltar
      passo={{ atual: passos.local, total: passos.total }}
      titulo="Onde fica?"
      rodape={<Botao testID="continuar-local" titulo={daRevisao ? 'Pronto' : 'Continuar'} desligado={!podeSeguir} porque="Complete o CEP" onPress={seguir} />}>
      <Campo
        testID="cep" grande rotulo="CEP" placeholder="59000-000" keyboardType="number-pad" autoComplete="postal-code" maxLength={9}
        value={formatarCep(rascunho.endereco.cep)}
        onChangeText={(t) => {
          const nova = consultarCep(t);
          if (nova.estado === 'atende' || nova.estado === 'confirmar') Keyboard.dismiss();
          alterar((r) => ({ ...r, endereco: trocarCep(r.endereco, t) }));
        }}
        erro={area.estado === 'fora' ? 'Ainda não chegamos aí. Confira o número.' : undefined}
      />
      {podeSeguir && <EnderecoDoCep cep={rascunho.endereco.cep} />}
      {area.estado === 'confirmar' && <Aviso tom="atencao" texto="Pode seguir. Vamos conferir se atendemos esse endereço." />}
    </Tela>
  );
}
