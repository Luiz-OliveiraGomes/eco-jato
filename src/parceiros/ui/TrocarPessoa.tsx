import { useState } from 'react';
import { View } from 'react-native';
import { useConsulta } from '@/estado/consulta';
import { Aviso, Divisor, Esqueleto, Icone, Pressionavel, Texto, espaco } from '@/ui';
import { nomeDaSituacao } from '../dominio/nomes';
import { parceiros, useParceiros, verComo } from '../estado/mundo';
import { Folha } from './Folha';
import { Monograma } from './Monograma';

function Pessoas({ aoFechar }: { aoFechar: () => void }) {
  const eu = useParceiros((s) => s.eu);
  const { dados } = useConsulta(async () => {
    const { rede } = await parceiros.gestaoParceiros.painel();
    const comConvite = new Set(Object.values(rede.atribuicoes).flatMap((a) => a.convites.filter((c) => c.estado === 'aberto').map((c) => c.parceiroId)));
    return rede.parceiros.map((p) => ({ p, convite: comConvite.has(p.id) })).sort((a, b) => Number(b.convite) - Number(a.convite));
  });
  const [presa, setPresa] = useState(false);
  if (!dados) return <Esqueleto altura={220} />;
  return (
    <View>
      {presa && <Aviso tom="atencao" texto="Há registros da visita ainda não enviados. Envie antes de trocar." />}
      {dados.map(({ p, convite }, i) => (
        <View key={p.id}>
          {i > 0 && <Divisor />}
          <Pressionavel testID={`ver-como-${p.id}`} onPress={() => void verComo(p.id).then((ok) => (ok ? aoFechar() : setPresa(true)))} accessibilityState={{ selected: p.id === eu }} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, paddingVertical: espaco.p }}>
            <Monograma nome={p.nome} cor={p.cor} lado={42} />
            <View style={{ flex: 1 }}>
              <Texto tipo="forte">{p.nome || 'Cadastro novo'}</Texto>
              <Texto tipo="apoio" cor={convite ? 'acao' : 'suave'}>{convite ? 'Tem convite aberto' : p.situacao === 'aprovado' ? p.bairro : nomeDaSituacao[p.situacao]}</Texto>
            </View>
            {p.id === eu && <Icone nome="check" cor="acao" />}
          </Pressionavel>
        </View>
      ))}
    </View>
  );
}
/** Só na demonstração: um aparelho faz o papel de várias pessoas. */
export function TrocarPessoa({ nome, cor }: { nome: string; cor: number }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <Pressionavel testID="trocar-pessoa" onPress={() => setAberta(true)} accessibilityLabel={`Vendo como ${nome || 'cadastro novo'}. Trocar`} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 48 }}>
        <Monograma nome={nome} cor={cor} lado={38} />
        <Texto tipo="forte" cor="sobrePalco" numberOfLines={1}>{nome || 'Cadastro novo'}</Texto>
        <Icone nome="chevron-down" cor="palcoSuave" tamanho={20} />
      </Pressionavel>
      <Folha aberta={aberta} titulo="Ver como" aoFechar={() => setAberta(false)}>{aberta && <Pessoas aoFechar={() => setAberta(false)} />}</Folha>
    </>
  );
}
