import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { mensagemDe } from '@/dominio/erro';
import type { Horario } from '@/dominio/tipos';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/servidor';
import { EscolherHorario } from '@/recursos/EscolherHorario';
import { Aviso, Botao, Esqueleto, Tela, Texto } from '@/ui';

export default function Remarcar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados: p, erro, recarregar } = useConsulta(() => servidor.cliente.pedido(id), id);
  const [novo, setNovo] = useState<Horario | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const [vez, setVez] = useState(0);
  const mudar = async () => {
    if (!novo || ocupado) return;
    setOcupado(true);
    try {
      await servidor.cliente.remarcar(id, novo);
      router.back();
    } catch (e) {
      setFalha(e);
      setNovo(null);
      setVez((n) => n + 1);
    }
    setOcupado(false);
  };
  return (
    <Tela voltar titulo="Mudar horário" rodape={<Botao testID="confirmar-remarcar" titulo="Trocar horário" desligado={!novo} ocupado={ocupado} onPress={() => void mudar()} />}>
      {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
      {p ? (
        <>
          <Texto cor="suave">{`O horário atual só sai quando o novo estiver garantido: ${nomeDoDia(p.horario.data, new Date()).toLowerCase()}, ${textoDaJanela(p.horario)}.`}</Texto>
          <EscolherHorario key={vez} remarcando={id} duracaoMin={p.duracaoMin} escolhido={novo} aoEscolher={setNovo} />
        </>
      ) : erro ? (
        <Aviso tom="erro" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />
      ) : (
        <Esqueleto altura={200} />
      )}
    </Tela>
  );
}
