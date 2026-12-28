import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { formatarCelular } from '@/dominio/area';
import { mensagemDe } from '@/dominio/erro';
import { pedirExclusao, sair, temRegistroPreso } from '@/estado/conta';
import { useConsulta } from '@/estado/consulta';
import { useRascunho } from '@/estado/rascunho';
import { useParceiroAtual, useSessao, useVinculos } from '@/estado/sessao';
import { nomeDaSituacao } from '@/parceiros/dominio/nomes';
import { parceiros } from '@/parceiros/estado/mundo';
import { FolhaDeEntrada } from '@/recursos/Entrada';
import { Aviso, Botao, Cartao, Divisor, Esqueleto, Linha, Tela, Texto, espaco } from '@/ui';

const abrir = (rota: string) => () => router.push(rota as Href);

/** Um caminho só para quem presta serviço, conforme a situação do cadastro. */
function MeuCadastro() {
  const id = useParceiroAtual();
  const { dados } = useConsulta(async () => (id ? parceiros.parceiro.eu(id) : null), id);
  if (!id) return <Linha testID="quero-prestar" icone="account-hard-hat-outline" titulo="Quero prestar serviços" onPress={abrir('/parceiro/cadastro')} />;
  const liberado = dados?.situacao === 'aprovado' || dados?.situacao === 'suspenso';
  return <Linha testID="area-profissional" icone="account-hard-hat-outline" titulo={liberado ? 'Abrir área profissional' : 'Acompanhar candidatura'} apoio={dados ? nomeDaSituacao[dados.situacao] : undefined} onPress={abrir('/parceiro')} />;
}

export default function Conta() {
  const { conta, lida } = useSessao();
  const { gestao, equipe } = useVinculos();
  const rascunho = useRascunho((s) => s.rascunho);
  const [entrar, setEntrar] = useState<'conta' | 'prestar' | null>(null);
  const [falha, setFalha] = useState<unknown>(null);
  const privacidade = <Linha icone="shield-check-outline" titulo="Privacidade" apoio="O que guardamos e por quanto tempo" onPress={abrir('/privacidade')} />;
  if (!lida) return <Tela aba titulo="Conta"><Esqueleto altura={180} /></Tela>;

  if (!conta)
    return (
      <Tela aba titulo="Conta">
        <View style={{ gap: espaco.p }}>
          <Texto tipo="secao">Acompanhe suas limpezas</Texto>
          <Texto cor="suave">Pedidos, relatórios e lembretes no mesmo lugar.</Texto>
        </View>
        <View style={{ gap: espaco.p }}>
          <Botao testID="entrar" titulo="Entrar" onPress={() => setEntrar('conta')} />
          <Botao testID="criar" tipo="contorno" titulo="Criar conta" onPress={() => setEntrar('conta')} />
          <Botao testID="visitante" tipo="texto" titulo="Continuar como visitante" onPress={() => router.navigate('/')} />
        </View>
        <Cartao>
          <Linha testID="quero-prestar" icone="account-hard-hat-outline" titulo="Quero prestar serviços" onPress={() => setEntrar('prestar')} />
          <Divisor />
          {privacidade}
        </Cartao>
        <FolhaDeEntrada
          aberta={!!entrar} porque={entrar === 'prestar' ? 'O cadastro de prestador fica na sua conta. Se já tem uma, use o mesmo celular.' : undefined}
          aoFechar={() => setEntrar(null)} aoEntrar={entrar === 'prestar' ? () => router.push((useSessao.getState().conta?.vinculos.parceiroId ? '/parceiro' : '/parceiro/cadastro') as Href) : undefined}
        />
      </Tela>
    );

  const confirmarSaida = () =>
    Alert.alert('Sair da conta?', temRegistroPreso() ? 'Há registro de visita sem enviar. Ele fica guardado para quando você voltar com este celular.' : rascunho.pecas.length ? 'O pedido que você não enviou será apagado deste aparelho.' : 'Seus pedidos continuam na conta.', [
      { text: 'Ficar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => void sair().catch(setFalha) },
    ]);
  const confirmarExclusao = () =>
    Alert.alert('Pedir a exclusão da conta?', 'A Eco Jato confere se há visita ou pagamento em aberto antes de apagar.', [
      { text: 'Manter conta', style: 'cancel' },
      { text: 'Pedir exclusão', style: 'destructive', onPress: () => void pedirExclusao().catch(setFalha) },
    ]);
  const { endereco } = rascunho;
  return (
    <Tela aba titulo={conta.nome} apoio={formatarCelular(conta.celular)}>
      {!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}
      {conta.exclusaoPedida && <Aviso texto="Exclusão pedida. A conta segue aberta até a Eco Jato responder." />}
      <Cartao>
        <Linha icone="clipboard-text-outline" titulo="Meus pedidos" apoio="Ajuda e relatório ficam em cada pedido" onPress={() => router.navigate('/pedidos')} />
        <Divisor />
        <Linha icone="map-marker-outline" titulo={endereco.rua ? `${endereco.rua}, ${endereco.numero}` : 'Endereço e contato da visita'} apoio={endereco.rua ? endereco.cidade : undefined} onPress={() => router.push({ pathname: '/pedir/contato', params: { de: 'conta' } })} />
      </Cartao>
      <Cartao>
        {gestao && <><Linha testID="abrir-gestao" icone="view-dashboard-outline" titulo="Gestão" onPress={abrir('/gestao')} /><Divisor /></>}
        {equipe && <><Linha testID="abrir-equipe" icone="van-utility" titulo="Agenda da equipe" onPress={abrir('/equipe')} /><Divisor /></>}
        {!gestao && !equipe && <><MeuCadastro /><Divisor /></>}
        {privacidade}
      </Cartao>
      <View>
        <Botao testID="sair" tipo="contorno" titulo="Sair" onPress={confirmarSaida} />
        {!conta.exclusaoPedida && <Botao testID="excluir-conta" tipo="perigo" titulo="Pedir exclusão da conta" onPress={confirmarExclusao} />}
      </View>
    </Tela>
  );
}
