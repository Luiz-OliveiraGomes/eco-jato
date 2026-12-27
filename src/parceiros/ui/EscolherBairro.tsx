import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { Campo, Divisor, Pressionavel, Texto } from '@/ui';
import { bairros, type Bairro } from '../dados/bairros';
import { Folha } from './Folha';

const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function EscolherBairro({ aberta, aoFechar, aoEscolher }: { aberta: boolean; aoFechar: () => void; aoEscolher: (b: Bairro) => void }) {
  const [busca, setBusca] = useState('');
  const lista = bairros.filter((b) => simples(b.nome).includes(simples(busca.trim()))).sort((a, b) => a.nome.localeCompare(b.nome)).slice(0, busca ? 12 : 80);
  return (
    <Folha aberta={aberta} titulo="Qual bairro?" aoFechar={aoFechar}>
      <Campo rotulo="Buscar" placeholder="Capim Macio" value={busca} onChangeText={setBusca} autoCorrect={false} />
      <View>
        {lista.map((b, i) => (
          <View key={`${b.nome}${b.cidade}`}>
            {i > 0 && <Divisor />}
            <Pressionavel testID={`bairro-${b.nome}`} onPress={() => { Keyboard.dismiss(); setBusca(''); aoEscolher(b); }} style={{ minHeight: 52, justifyContent: 'center' }}>
              <Texto tipo="forte">{b.nome}</Texto>
              {b.cidade !== 'Natal' && <Texto tipo="apoio" cor="suave">{b.cidade}</Texto>}
            </Pressionavel>
          </View>
        ))}
        {!lista.length && <Texto cor="suave">Nenhum bairro com esse nome no mapa.</Texto>}
      </View>
    </Folha>
  );
}
