import { useLocalSearchParams } from 'expo-router';
import { duracaoMinutos } from '@/dominio/estimativa';
import { useRascunho } from '@/estado/rascunho';
import { useParceiros } from '@/parceiros/estado/mundo';
import { useAgendaDoPedido } from '@/parceiros/estado/pedido';
import { EscolherHorario } from '@/recursos/EscolherHorario';
import { SeloDemo } from '@/recursos/SeloDemo';
import { avancar, passos } from '@/recursos/pedir';
import { Botao, Tela } from '@/ui';

export default function Quando() {
  const daRevisao = useLocalSearchParams<{ de?: string }>().de === 'revisao';
  const { rascunho, alterar } = useRascunho();
  const agenda = useAgendaDoPedido(rascunho);
  const pessoa = useParceiros((s) => (s.ligado && s.escolha?.modo === 'escolhido' ? s.escolha.nome.split(' ')[0] : null));
  return (
    <Tela
      voltar
      direita={<SeloDemo curto />}
      passo={{ atual: passos.horario, total: passos.total }}
      titulo="Quando chegamos?"
      apoio={pessoa ? `${pessoa} chega dentro do intervalo.` : 'A equipe chega dentro do intervalo.'}
      rodape={<Botao testID="continuar-horario" titulo={daRevisao ? 'Voltar à revisão' : 'Continuar'} desligado={!rascunho.horario} porque="Escolha um horário" onPress={() => avancar(daRevisao, 'contato')} />}>
      <EscolherHorario agenda={agenda} duracaoMin={duracaoMinutos(rascunho.pecas)} escolhido={rascunho.horario} aoEscolher={(horario) => alterar((r) => ({ ...r, horario }))} />
    </Tela>
  );
}
