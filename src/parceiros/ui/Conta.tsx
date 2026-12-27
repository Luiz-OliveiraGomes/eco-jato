import { useState } from 'react';
import { View } from 'react-native';
import { formatarReais } from '@/dominio/estimativa';
import { Pressionavel, Texto, espaco, useCorDaPeca, useCores } from '@/ui';
import type { Condicoes } from '../dominio/tipos';
import { curto } from './LinhaProfissional';

export type Partes = Pick<Condicoes, 'bruto' | 'comissao' | 'deslocamento' | 'insumos' | 'liquido'>;
/** O valor inteiro em uma faixa: o que fica com a pessoa e para onde vai o resto. */
export function Conta({ c, pct }: { c: Partes; pct: number }) {
  const cores = useCores();
  const cor = useCorDaPeca();
  const partes = [
    { nome: 'Fica com você', valor: c.liquido, fundo: cores.acao },
    { nome: `Eco Jato (${pct}%)`, valor: c.comissao, fundo: cor('tapete').b },
    { nome: 'Deslocamento', valor: c.deslocamento, fundo: cor('colchao').b },
    { nome: 'Produto', valor: c.insumos, fundo: cor('poltrona').b },
  ];
  return (
    <View style={{ gap: espaco.m }}>
      <View accessible={false} style={{ flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden', gap: 2 }}>
        {partes.map((p) => <View key={p.nome} style={{ flexGrow: Math.max(p.valor, 0), flexBasis: 0, backgroundColor: p.fundo }} />)}
      </View>
      <View style={{ flexDirection: 'row' }}><Texto style={{ flex: 1 }}>Cliente paga</Texto><Texto tipo="forte">{formatarReais(c.bruto)}</Texto></View>
      {partes.slice(1).map((p) => (
        <View key={p.nome} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
          <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: p.fundo }} />
          <Texto cor="suave" style={{ flex: 1 }}>{p.nome}</Texto>
          <Texto cor="suave">{`− ${formatarReais(p.valor)}`}</Texto>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
        <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: cores.acao }} />
        <Texto tipo="forte" style={{ flex: 1 }}>Fica com você</Texto>
        <Texto tipo="secao" cor="acao">{formatarReais(c.liquido)}</Texto>
      </View>
    </View>
  );
}

const regras = (visita: string) => [
  ['Se o cliente cancelar', 'Antes de você sair, o horário fica livre e não há taxa.'],
  ['Se a peça for diferente', 'Você avisa no local. O novo valor vale para os dois.'],
  ['Se não der para atender', `Você recebe ${visita} pela ida.`],
  ['Se houver reclamação', 'A gestão ouve os dois lados. Retorno de garantia é pago.'],
];
/** Condições antes do aceite. São exemplos, para os sócios decidirem. */
export function Combinados({ visita }: { visita: number }) {
  const [aberta, setAberta] = useState<number | null>(null);
  return (
    <View style={{ gap: espaco.mini }}>
      <Texto tipo="secao">Combinados</Texto>
      <Texto tipo="apoio" cor="atencao">Regras de exemplo, a definir.</Texto>
      {regras(curto(visita)).map(([titulo, texto], i) => (
        <Pressionavel key={titulo} onPress={() => setAberta(aberta === i ? null : i)} accessibilityState={{ expanded: aberta === i }} style={{ paddingVertical: espaco.m }}>
          <View style={{ flexDirection: 'row' }}><Texto tipo="forte" style={{ flex: 1 }}>{titulo}</Texto><Texto cor="acao" tipo="forte">{aberta === i ? '−' : '+'}</Texto></View>
          {aberta === i && <Texto cor="suave">{texto}</Texto>}
        </Pressionavel>
      ))}
    </View>
  );
}
