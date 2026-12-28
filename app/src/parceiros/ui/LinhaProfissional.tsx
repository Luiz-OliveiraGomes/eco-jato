import { View } from 'react-native';
import { horaCurta, nomeDoDia } from '@/dominio/agenda';
import { formatarReais } from '@/dominio/estimativa';
import { Pressionavel, Texto, espaco } from '@/ui';
import type { Profissional } from '../dominio/busca';
import { precoInicial, textoKm } from '../dominio/regras';
import { Monograma } from './Monograma';
import { Nota } from './Nota';

export const curto = (centavos: number) => formatarReais(centavos).replace(/,00$/, '');
export const precoDe = (p: Pick<Profissional, 'centavos' | 'especialidades' | 'fator'>) =>
  p.centavos !== null ? { texto: curto(p.centavos), aPartir: false } : { texto: curto(Math.min(...p.especialidades.map((t) => precoInicial(t, p.fator)))), aPartir: true };
export const proximaTexto = (p: Pick<Profissional, 'proxima'>) =>
  p.proxima ? `${nomeDoDia(p.proxima.data, new Date()).split(',')[0]}, ${horaCurta(p.proxima.inicio)}` : 'Agenda cheia';

/** A mesma informação no cartão do mapa e na lista. */
export function LinhaProfissional({ p, aoTocar }: { p: Profissional; aoTocar: () => void }) {
  const preco = precoDe(p);
  return (
    <Pressionavel
      testID={`profissional-${p.id}`} onPress={aoTocar}
      accessibilityLabel={`${p.nome}. ${p.resumo.total ? `Nota ${(p.resumo.soma / p.resumo.total).toFixed(1)}` : 'Novo na plataforma'}. Cerca de ${textoKm(p.km)}. ${preco.aPartir ? 'A partir de ' : ''}${preco.texto}. Próximo horário: ${proximaTexto(p)}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.m }}>
      <Monograma nome={p.nome} cor={p.cor} lado={54} />
      <View style={{ flex: 1, gap: 1 }}>
        <Texto tipo="forte" numberOfLines={1}>{p.nome}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p, flexWrap: 'wrap' }}>
          <Nota resumo={p.resumo} />
          <Texto tipo="apoio" cor="suave">{textoKm(p.km)}</Texto>
        </View>
        <Texto tipo="apoioForte" cor="acao" numberOfLines={1}>{proximaTexto(p)}</Texto>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {preco.aPartir && <Texto tipo="apoio" cor="suave">desde</Texto>}
        <Texto tipo="secao">{preco.texto}</Texto>
      </View>
    </Pressionavel>
  );
}
