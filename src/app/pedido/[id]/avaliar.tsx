import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { mensagemDe } from '@/dominio/erro';
import { useConsulta } from '@/estado/consulta';
import { parceiros } from '@/parceiros/estado/mundo';
import { soComParceiros } from '@/parceiros/estado/so-com-parceiros';
import { Monograma } from '@/parceiros/ui/Monograma';
import { Estrelas } from '@/parceiros/ui/Nota';
import { Aviso, Botao, Campo, Escolha, Tela, espaco } from '@/ui';

const boas = ['Pontual', 'Cuidado', 'Explicou bem', 'Bom resultado'];
const ruins = ['Atraso', 'Descuido', 'Faltou explicar', 'Resultado ruim'];

function Avaliar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dados: a } = useConsulta(() => parceiros.procura.acompanhar(id), id);
  const [nota, setNota] = useState(0);
  const [marcas, setMarcas] = useState<string[]>([]);
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<'nada' | 'enviando' | 'feito'>('nada');
  const [falha, setFalha] = useState<unknown>(null);
  const p = a?.profissional;
  const enviar = async () => {
    setEstado('enviando');
    setFalha(null);
    try {
      await parceiros.procura.avaliar(id, { nota, marcas, texto: texto.trim() });
      setEstado('feito');
      setTimeout(() => router.back(), 500);
    } catch (e) {
      setFalha(e);
      setEstado('nada');
    }
  };
  return (
    <Tela
      voltar titulo="Como foi?" apoio={p?.nome}
      rodape={<>{!!falha && <Aviso tom="erro" texto={mensagemDe(falha)} />}<Botao testID="enviar-avaliacao" titulo="Enviar avaliação" desligado={!nota} porque="Toque nas estrelas" ocupado={estado === 'enviando'} feito={estado === 'feito'} onPress={() => void enviar()} /></>}>
      <View style={{ alignItems: 'center', gap: espaco.g, paddingVertical: espaco.g }}>
        {p && <Monograma nome={p.nome} cor={p.cor} lado={88} />}
        <Estrelas nota={nota} lado={40} aoMudar={(n) => { if ((n >= 4) !== (nota >= 4)) setMarcas([]); setNota(n); }} />
      </View>
      {nota > 0 && (
        <>
          <Escolha varios titulo={nota >= 4 ? 'O que foi bom?' : 'O que faltou?'} itens={(nota >= 4 ? boas : ruins).map((m) => ({ valor: m, nome: m }))} marcados={marcas} aoMudar={(m) => setMarcas(marcas.includes(m) ? marcas.filter((x) => x !== m) : [...marcas, m])} />
          <Campo rotulo="Comentário" placeholder="Opcional" multiline maxLength={280} value={texto} onChangeText={setTexto} />
        </>
      )}
    </Tela>
  );
}
export default soComParceiros(Avaliar);
