import { router } from 'expo-router';
import { View } from 'react-native';
import { descreverPeca } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, DesenhoPeca, Entra, Esqueleto, Icone, Pressionavel, Quadro, Tela, Texto, Vazio, espaco, raio, sombra, useCores } from '@/ui';

export default function Casa() {
  const cores = useCores();
  const { dados, erro, carregando, recarregar } = useConsulta(servidor.cliente.moveis);
  return (
    <Tela aba titulo="Minha Casa" direita={<SeloDemo />} atualizar={{ ocupado: carregando && !!dados, onRefresh: recarregar }}>
      {!!erro && <Aviso tom="erro" icone="wifi-off" texto={mensagemDe(erro)} acao={{ titulo: 'Tentar de novo', onPress: recarregar }} />}
      {!dados && !erro && <><Esqueleto altura={120} /><Esqueleto altura={120} /></>}
      {dados?.length === 0 && (
        <Vazio titulo="Sua casa começa aqui" apoio="Cada peça limpa ganha uma etiqueta com o histórico." acao={{ titulo: 'Pedir a primeira', onPress: () => router.navigate('/') }}>
          <DesenhoPeca peca={{ tipo: 'poltrona', opcoes: {} }} largura={120} />
        </Vazio>
      )}
      {dados?.map((m, i) => (
        <Entra key={m.id} ordem={i}>
          <Pressionavel
            testID={`movel-${m.id}`} onPress={() => router.push(`/casa/${m.id}`)} accessibilityLabel={`${m.apelido}. ${descreverPeca(m)}. Abrir histórico`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.g, padding: espaco.m, borderRadius: raio.cartao, backgroundColor: cores.superficie, boxShadow: sombra }}>
            <Quadro peca={m} lado={96} />
            <View style={{ flex: 1 }}>
              <Texto tipo="secao">{m.apelido}</Texto>
              <Texto tipo="apoio" cor="suave">{descreverPeca(m)}</Texto>
            </View>
            <Icone nome="chevron-right" cor="suave" />
          </Pressionavel>
        </Entra>
      ))}
    </Tela>
  );
}
