import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { CLIENTE_DEMO } from '@/dados/servidor-demo';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { Aviso, Botao, Cartao, Costura, Divisor, Linha, Texto, espaco, useCores } from '@/ui';
import { proximoPasso, totalDoRoteiro } from '../dominio/roteiro';
import { ligarParceiros, parceiros, useParceiros, verComo } from '../estado/mundo';

function Roteiro({ avisar }: { avisar: (t: string) => void }) {
  const { dados, recarregar } = useConsulta(parceiros.gestaoParceiros.painel);
  if (!dados) return null;
  const passo = proximoPasso(dados.rede, dados.pedidos, CLIENTE_DEMO);
  const temConvite = dados.pedidos.some((p) => dados.rede.atribuicoes[p.id].convites.some((c) => c.estado === 'aberto'));
  const abrir = async () => {
    if (passo.verComo && !(await verComo(passo.verComo))) return avisar('Há registros da visita ainda não enviados. Volte a internet simulada para Normal.');
    router.dismissTo('/');
    if (passo.rota !== '/') router.push(passo.rota as Href);
  };
  return (
    <>
      <Cartao>
        <View style={{ gap: espaco.m, paddingVertical: espaco.m }}>
          <Costura parte={(passo.n - 1) / (totalDoRoteiro - 1)} nos={totalDoRoteiro} rotulo={`Passo ${passo.n} de ${totalDoRoteiro}`} />
          <View>
            <Texto tipo="apoioForte" cor="acao">{passo.quem}</Texto>
            <Texto tipo="secao">{passo.texto}</Texto>
          </View>
          <Botao testID="roteiro" icone="arrow-right" titulo={`Continuar como ${passo.quem === 'Gestão' ? 'gestão' : passo.quem.toLowerCase()}`} onPress={() => void abrir()} />
        </View>
      </Cartao>
      {temConvite && (
        <Botao
          testID="vencer" tipo="contorno" icone="timer-off-outline" titulo="Vencer convites abertos"
          onPress={() => parceiros.controle.vencer().then(() => { avisar('Os convites abertos venceram.'); recarregar(); }, (e: unknown) => avisar(mensagemDe(e)))}
        />
      )}
    </>
  );
}

/** Opção da demonstração. Começa desligada e guarda os dados em outro banco. */
export function OpcaoParceiros({ avisar }: { avisar: (t: string) => void }) {
  const cores = useCores();
  const ligado = useParceiros((s) => s.ligado);
  const [mudando, setMudando] = useState(false);
  const mudar = async (v: boolean) => {
    setMudando(true);
    if (!(await ligarParceiros(v))) avisar('Há registros da visita ainda não enviados. Volte a internet simulada para Normal.');
    setMudando(false);
  };
  return (
    <>
      <Cartao>
        <Linha
          icone="map-marker-account-outline" titulo="Simular área de parceiros" apoio={ligado ? 'Ligada, com dados separados' : 'Desligada'}
          direita={<Switch testID="ligar-parceiros" accessibilityLabel="Simular área de parceiros" disabled={mudando} value={ligado} onValueChange={(v) => void mudar(v)} trackColor={{ true: cores.acao, false: cores.borda }} thumbColor={cores.superficie} />}
        />
      </Cartao>
      {ligado && <Aviso texto="Ideia em teste. Pessoas, preços, comissão e regras são inventados." />}
      {ligado && <Roteiro avisar={avisar} />}
    </>
  );
}

export function LinhaParceiro() {
  const ligado = useParceiros((s) => s.ligado);
  if (!ligado) return null;
  return (
    <>
      <Divisor />
      <Linha testID="ver-parceiro" icone="account-hard-hat-outline" titulo="Parceiro" apoio="Convites, agenda e ganhos" onPress={() => { router.dismissTo('/'); router.push('/parceiro' as Href); }} />
    </>
  );
}
