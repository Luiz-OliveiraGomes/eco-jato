import { View } from 'react-native';
import { Icone, Pressionavel, Texto, type Cores } from '@/ui';
import { textoDaNota } from '../dominio/regras';

/** Quem ainda não tem avaliação aparece como novo, nunca com nota zero. */
export function Nota({ resumo, cor = 'texto', completa }: { resumo: { soma: number; total: number }; cor?: keyof Cores; completa?: boolean }) {
  const nota = resumo.total ? resumo.soma / resumo.total : null;
  return (
    <View accessible accessibilityLabel={nota ? `Nota ${textoDaNota(nota)}, ${resumo.total} avaliações` : 'Novo na plataforma'} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Icone nome={nota ? 'star' : 'star-four-points-outline'} cor={cor} tamanho={16} />
      <Texto tipo="apoioForte" cor={cor}>{nota ? `${textoDaNota(nota)}${completa ? ` (${resumo.total})` : ''}` : 'Novo'}</Texto>
    </View>
  );
}
export function Estrelas({ nota, aoMudar, lado = 18 }: { nota: number; aoMudar?: (n: number) => void; lado?: number }) {
  return (
    <View accessibilityLabel={aoMudar ? undefined : `${nota} de 5 estrelas`} style={{ flexDirection: 'row', gap: aoMudar ? 6 : 1, justifyContent: aoMudar ? 'center' : 'flex-start' }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const estrela = <Icone nome={n <= nota ? 'star' : 'star-outline'} cor={n <= nota ? 'acao' : 'borda'} tamanho={lado} />;
        return aoMudar ? (
          <Pressionavel key={n} testID={`estrela-${n}`} vibrar accessibilityRole="radio" accessibilityState={{ checked: n === nota }} accessibilityLabel={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`} onPress={() => aoMudar(n)} style={{ padding: 4 }}>{estrela}</Pressionavel>
        ) : <View key={n}>{estrela}</View>;
      })}
    </View>
  );
}
