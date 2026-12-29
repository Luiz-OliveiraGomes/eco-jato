import { aplicarCombo, valorDe } from './precos';
import { novaPeca } from './catalogo';
import type { Peca, TipoPeca, Valor, ValorDefinido } from './tipos';

type PecaDoCombo = { tipo: TipoPeca; opcoes: Record<string, string> };
/** O tecido não muda o preço, então fica para a pessoa dizer. */
const pecas: PecaDoCombo[] = [
  { tipo: 'colchao', opcoes: { tamanho: 'casal', cabeceira: 'nao' } },
  { tipo: 'sofa', opcoes: { modelo: 'fixo', lugares: '2', tecido: 'nao_sei' } },
];
const igual = (p: Pick<Peca, 'tipo' | 'opcoes'>, c: PecaDoCombo) =>
  p.tipo === c.tipo && Object.entries(c.opcoes).every(([k, v]) => k === 'tecido' || p.opcoes[k] === v);

/** Valor da tabela, já com os 15% quando as peças do combo estão no pedido. */
export function valorComCombo(doPedido: Peca[]): Valor {
  const valor = valorDe(doPedido);
  if (valor.tipo !== 'definido') return valor;
  const achadas = pecas.map((c) => doPedido.find((p) => p.quantidade === 1 && igual(p, c)));
  return achadas.every((p) => !!p) ? aplicarCombo(valor, doPedido, achadas.map((p) => p.id)) : valor;
}

const exemplo = valorComCombo(pecas.map((c, i) => ({ ...novaPeca(c.tipo, String(i)), opcoes: c.opcoes }))) as ValorDefinido;
/** `precos`: o de cada peça sozinha, na ordem de `pecas`. */
export const comboCamaSofa = { pecas, igual, precos: (exemplo.itens ?? []).map((x) => x.centavos ?? 0), de: exemplo.subtotal ?? exemplo.centavos, por: exemplo.centavos };
