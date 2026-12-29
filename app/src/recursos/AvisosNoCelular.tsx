import { useState } from 'react';
import { Linking, Switch } from 'react-native';
import { mensagemDe } from '@/dominio/erro';
import { desligarAvisos, ligarAvisos, podeAvisar } from '@/parceiros/estado/avisos';
import { useAvisos } from '@/parceiros/estado/vistos';
import { Aviso, Cartao, Linha, useCores } from '@/ui';

function useLigar() {
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [negado, setNegado] = useState(false);
  const mudar = async (sim: boolean) => {
    if (ocupado) return;
    setOcupado(true);
    setFalha(null);
    setNegado(false);
    try { if (sim) setNegado(!(await ligarAvisos())); else await desligarAvisos(); } catch (e) { setFalha(mensagemDe(e)); }
    setOcupado(false);
  };
  const aviso = negado ? <Aviso tom="atencao" texto="O celular está bloqueando os avisos da Eco Jato." acao={{ titulo: 'Abrir ajustes do celular', onPress: () => void Linking.openSettings() }} /> : falha ? <Aviso tom="erro" texto={falha} acao={{ titulo: 'Tentar de novo', onPress: () => void mudar(true) }} /> : null;
  return { ocupado, mudar, aviso };
}

/** Convida uma vez. Depois que a pessoa responde, só no Perfil. */
export function ConviteParaAvisos() {
  const ligado = useAvisos((s) => s.ligado), { mudar, aviso } = useLigar();
  if (!podeAvisar || ligado !== null) return null;
  return aviso ?? <Aviso icone="bell-outline" texto="Quer um aviso no celular quando chegar convite?" acao={{ titulo: 'Quero ser avisado', onPress: () => void mudar(true) }} />;
}
export function ChaveDeAvisos() {
  const cores = useCores(), { ligado, endereco } = useAvisos(), { ocupado, mudar, aviso } = useLigar();
  if (!podeAvisar) return null;
  return (
    <>
      <Cartao>
        <Linha
          icone="bell-outline" titulo="Avisos no celular" apoio={!ligado ? 'Convites, visitas e pagamentos' : endereco ? 'Chegam na hora' : 'O celular confere de tempos em tempos'}
          direita={<Switch testID="avisos" accessibilityLabel="Avisos no celular" disabled={ocupado} value={!!ligado} onValueChange={(v) => void mudar(v)} trackColor={{ true: cores.destaque, false: cores.borda }} thumbColor="#FFFFFF" />} />
      </Cartao>
      {aviso}
    </>
  );
}
