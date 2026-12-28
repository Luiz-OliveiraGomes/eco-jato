import { useState } from 'react';
import { View } from 'react-native';
import { descreverPeca } from '@/dominio/catalogo';
import { formatarReais, lerReais } from '@/dominio/estimativa';
import { descontoDoCombo, fecharOrcamento, orcar, type PrecoDado } from '@/dominio/precos';
import type { Peca, Pedido, ValorDefinido } from '@/dominio/tipos';
import { Campo, Cartao, Divisor, Escolha, Texto, espaco } from '@/ui';

const Conta = ({ nome, valor, forte }: { nome: string; valor: string; forte?: boolean }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espaco.m }}>
    <Texto tipo={forte ? 'forte' : 'corpo'} style={{ flexShrink: 1 }}>{nome}</Texto>
    <Texto tipo={forte ? 'secao' : 'corpo'}>{valor}</Texto>
  </View>
);
/** Subtotal, desconto e total, como o cliente vê. */
export function ContaDoValor({ valor }: { valor: ValorDefinido }) {
  if (!valor.desconto) return null;
  return (
    <View style={{ gap: espaco.mini, paddingVertical: espaco.m }}>
      <Conta nome="Subtotal" valor={formatarReais(valor.subtotal ?? valor.centavos)} />
      <Conta nome={`Combo, ${descontoDoCombo}%`} valor={`− ${formatarReais(valor.desconto)}`} />
      <Conta nome="Total" valor={formatarReais(valor.centavos)} forte />
    </View>
  );
}

/** Quais peças entram no combo. Quem decide é a gestão. */
export const EscolherCombo = ({ pecas, marcadas, aoMudar }: { pecas: Peca[]; marcadas: string[]; aoMudar: (ids: string[]) => void }) => (
  <Escolha
    varios titulo={`Combo de ${descontoDoCombo}%: quais peças entram?`} marcados={marcadas} itens={pecas.map((p) => ({ valor: p.id, nome: `${p.quantidade}× ${descreverPeca(p)}` }))}
    aoMudar={(id) => aoMudar(marcadas.includes(id) ? marcadas.filter((x) => x !== id) : [...marcadas, id])}
  />
);
export const cabeCombo = (pecas: Peca[]) => pecas.reduce((n, p) => n + p.quantidade, 0) > 1;

type Preenchido = { textos: Record<string, string>; cortesias: string[]; combo: string[] };
const nada: Preenchido = { textos: {}, cortesias: [], combo: [] };

/** Estado do valor que a gestão está fechando. `valor` nulo enquanto faltar preço de alguma peça. */
export function useFecharValor(p: Pick<Pedido, 'pecas'> | null) {
  const [feito, setFeito] = useState(nada);
  const dados: Record<string, PrecoDado> = {};
  for (const [id, t] of Object.entries(feito.textos)) { const c = lerReais(t); if (c) dados[id] = c; }
  for (const id of feito.cortesias) dados[id] = 'cortesia';
  let valor: ValorDefinido | null = null;
  try { if (p) valor = fecharOrcamento(p.pecas, dados, feito.combo); } catch { /* ainda falta preço, ou o combo tem uma peça só */ }
  return { feito, setFeito, dados, valor };
}

export function FecharValor({ pecas, estado: { feito, setFeito, valor } }: { pecas: Peca[]; estado: ReturnType<typeof useFecharValor> }) {
  const { itens } = orcar(pecas);
  const temSofa = pecas.some((p) => p.tipo === 'sofa');
  return (
    <Cartao>
      {pecas.map((p, i) => {
        const item = itens[i], cortesia = feito.cortesias.includes(p.id);
        return (
          <View key={p.id}>
            {i > 0 && <Divisor />}
            <View style={{ gap: espaco.p, paddingVertical: espaco.m }}>
              <Conta nome={`${p.quantidade}× ${descreverPeca(p)}`} valor={cortesia ? 'Cortesia' : item.centavos !== null ? formatarReais(item.centavos) : ''} forte />
              {item.motivos.length > 0 && <Texto tipo="apoioForte" cor="atencao">{item.motivos.join(', ')}</Texto>}
              {p.tipo === 'puff' && temSofa && (
                <Escolha itens={[{ valor: 'sim', nome: 'Dar de cortesia' }]} varios marcados={cortesia ? ['sim'] : []} aoMudar={() => setFeito((f) => ({ ...f, combo: f.combo.filter((x) => x !== p.id), cortesias: cortesia ? f.cortesias.filter((x) => x !== p.id) : [...f.cortesias, p.id] }))} />
              )}
              {item.estado !== 'preco' && !cortesia && (
                <Campo testID={`preco-${i}`} rotulo="Valor desta peça" placeholder="0,00" keyboardType="decimal-pad" maxLength={10} value={feito.textos[p.id] ?? ''} onChangeText={(t) => setFeito((f) => ({ ...f, textos: { ...f.textos, [p.id]: t.replace(/[^\d.,]/g, '') } }))} />
              )}
            </View>
          </View>
        );
      })}
      {cabeCombo(pecas) && <><Divisor /><View style={{ paddingVertical: espaco.m }}><EscolherCombo pecas={pecas.filter((p) => !feito.cortesias.includes(p.id))} marcadas={feito.combo} aoMudar={(combo) => setFeito((f) => ({ ...f, combo }))} /></View></>}
      {valor && valor.desconto ? <><Divisor /><ContaDoValor valor={valor} /></> : null}
    </Cartao>
  );
}
