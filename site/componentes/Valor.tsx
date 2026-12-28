import { descreverPeca, faltaEscolher } from '@/dominio/catalogo';
import { formatarReais, textoDoValor } from '@/dominio/estimativa';
import type { Peca, Valor as TipoValor } from '@/dominio/tipos';

/** O valor enquanto o pedido é montado: o total, ou a parte já conhecida e o que falta confirmar. */
export function Valor({ valor, pecas }: { valor: TipoValor; pecas: Peca[] }) {
  if (!pecas.length) return null;
  if (pecas.some((p) => p.tipo !== 'outro' && faltaEscolher(p).length)) return <><strong>Quase lá</strong><span>Complete as peças para ver o valor</span></>;
  const varias = pecas.reduce((s, p) => s + p.quantidade, 0) > 1;
  const aberto = valor.tipo === 'definido' ? [] : (valor.itens ?? []).flatMap((x) => { const p = pecas.find((y) => y.id === x.pecaId); return p && x.motivos.length ? [`${descreverPeca(p)}: ${x.motivos.join(', ').toLowerCase()}`] : []; });
  return (
    <>
      <strong>{valor.tipo === 'definido' || !valor.conhecido ? textoDoValor(valor) : <>{formatarReais(valor.conhecido)} <small>+ a confirmar</small></>}</strong>
      <span>{valor.tipo === 'definido' ? 'Pago só depois da limpeza' : 'A gente confere e manda o valor'}</span>
      {aberto.map((t) => <span key={t} className="motivo">{t}</span>)}
      {varias && <span className="motivo">Mais de uma peça pode ter 15% de desconto. A gente confirma.</span>}
    </>
  );
}

/** A conta do pedido já enviado. Só aparece quando há o que explicar. */
export function Conta({ valor }: { valor: TipoValor }) {
  if (valor.tipo !== 'definido' || !valor.desconto) return null;
  return (
    <dl className="conta-valor">
      <div><dt>Peças</dt><dd>{formatarReais(valor.subtotal ?? valor.centavos)}</dd></div>
      <div><dt>Combo de 15%</dt><dd>− {formatarReais(valor.desconto)}</dd></div>
      <div><dt>Total</dt><dd>{formatarReais(valor.centavos)}</dd></div>
    </dl>
  );
}
