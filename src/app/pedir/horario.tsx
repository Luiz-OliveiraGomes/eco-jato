import { useLocalSearchParams } from 'expo-router';
import { duracaoMinutos } from '@/dominio/estimativa';
import { useRascunho } from '@/estado/rascunho';
import { EscolherHorario } from '@/recursos/EscolherHorario';
import { SeloDemo } from '@/recursos/SeloDemo';
import { avancar, passos } from '@/recursos/pedir';
import { Botao, Tela } from '@/ui';

export default function Quando() {
  const daRevisao = useLocalSearchParams<{ de?: string }>().de === 'revisao';
  const { rascunho, alterar } = useRascunho();
  return (
    <Tela
      voltar
      direita={<SeloDemo curto />}
      passo={{ atual: passos.horario, total: passos.total }}
      titulo="Quando chegamos?"
      apoio="A equipe chega dentro do intervalo."
      rodape={<Botao testID="continuar-horario" titulo={daRevisao ? 'Voltar à revisão' : 'Continuar'} desligado={!rascunho.horario} porque="Escolha um horário" onPress={() => avancar(daRevisao, 'contato')} />}>
      <EscolherHorario duracaoMin={duracaoMinutos(rascunho.pecas)} escolhido={rascunho.horario} aoEscolher={(horario) => alterar((r) => ({ ...r, horario }))} />
    </Tela>
  );
}
