import { router } from 'expo-router';
import { formatarCelular } from '@/dominio/area';
import { useRascunho } from '@/estado/rascunho';
import { LinhaQueroSerParceiro } from '@/parceiros/ui/NoCliente';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Cartao, Divisor, Linha, Tela } from '@/ui';

export default function Conta() {
  const { contato, endereco } = useRascunho((s) => s.rascunho);
  return (
    <Tela aba titulo="Conta" direita={<SeloDemo />}>
      <Cartao>
        <Linha
          icone="account-outline"
          titulo={contato.nome || 'Seus dados'}
          apoio={contato.nome ? formatarCelular(contato.celular) : 'Pedidos só na hora de agendar'}
          onPress={() => router.push({ pathname: '/pedir/contato', params: { de: 'conta' } })}
        />
        {!!endereco.rua && <><Divisor /><Linha icone="map-marker-outline" titulo={`${endereco.rua}, ${endereco.numero}`} apoio={endereco.cidade} /></>}
      </Cartao>
      <LinhaQueroSerParceiro />
      <Cartao>
        <Linha icone="shield-check-outline" titulo="Privacidade" apoio="O que guardamos e por quanto tempo" onPress={() => router.push('/privacidade')} />
        <Divisor />
        <Linha icone="flask-outline" titulo="Painel de demonstração" apoio="Trocar de acesso e simular falhas" onPress={() => router.push('/demonstracao')} />
      </Cartao>
    </Tela>
  );
}
