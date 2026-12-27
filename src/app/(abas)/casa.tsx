import { router } from 'expo-router';
import { View } from 'react-native';
import { descreverPeca } from '@/dominio/catalogo';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { servidor } from '@/estado/demo';
import { SeloDemo } from '@/recursos/SeloDemo';
import { Aviso, DesenhoPeca, Esqueleto, Etiqueta, Icone, Pressionavel, Tela, Texto, Vazio, espaco } from '@/ui';

export default function Casa() {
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
      {dados?.map((m) => (
        <Pressionavel key={m.id} testID={`movel-${m.id}`} onPress={() => router.push(`/casa/${m.id}`)} accessibilityLabel={`${m.apelido}. ${descreverPeca(m)}. Abrir histórico`}>
          <Etiqueta style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m }}>
            <DesenhoPeca peca={m} largura={104} />
            <View style={{ flex: 1 }}>
              <Texto tipo="secao">{m.apelido}</Texto>
              <Texto tipo="apoio" cor="suave">{descreverPeca(m)}</Texto>
            </View>
            <Icone nome="chevron-right" cor="suave" />
          </Etiqueta>
        </Pressionavel>
      ))}
    </Tela>
  );
}
