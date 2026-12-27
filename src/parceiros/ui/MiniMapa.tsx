import { View } from 'react-native';
import { useConsulta } from '@/estado/consulta';
import { bairroPadrao, textoDaNota, notaDe } from '../dominio/regras';
import { parceiros } from '../estado/mundo';
import { Mapa } from './Mapa';

type Onde = { nome: string; cidade?: string; x: number; y: number };
/** Vista parada do bairro com quem atende ali. É só a porta de entrada do mapa grande. */
export function MiniMapa({ onde, altura }: { onde: Onde; altura: number }) {
  const { dados } = useConsulta(() => parceiros.procura.profissionais({ bairro: onde.nome, cidade: onde.cidade ?? bairroPadrao.cidade, pecas: [] }), `${onde.nome}${onde.cidade ?? ''}`);
  const perto = (dados ?? []).filter((p) => p.atendeArea).sort((a, b) => a.km - b.km).slice(0, 5);
  return (
    <View pointerEvents="none" style={{ height: altura }}>
      <Mapa parado foco={{ chave: onde.nome, x: onde.x, y: onde.y, km: 3.2 }} onde={onde} marcadores={perto.map((p) => ({ id: p.id, x: p.x, y: p.y, nome: p.nome, cor: p.cor, rotulo: textoDaNota(notaDe(p)) }))} />
    </View>
  );
}
