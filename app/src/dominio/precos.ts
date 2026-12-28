import { lerMedida, naoAtendemos, nomeDoSinal } from './catalogo';
import { ErroApp } from './erro';
import { formatarReais } from './estimativa';
import type { ItemDePreco, Peca, TipoPeca, Valor, ValorDefinido } from './tipos';

/** Preços ao cliente informados pelo sócio, em centavos. Mudou um preço, muda a versão. */
export const versaoDaTabela = '2026-12-27';
export const descontoDoCombo = 15;
const real = (n: number) => n * 100;
const porMetro = real(30);

type Leitura = { centavos: number | null; motivo?: string };
const achar = (precos: Record<string, number>, chave: string | undefined, motivo: string): Leitura =>
  chave !== undefined && chave in precos ? { centavos: real(precos[chave]) } : { centavos: null, motivo };

function sofa(o: Record<string, string>): Leitura {
  if (o.modelo === 'fixo') return achar({ '2': 160, '3': 180 }, o.lugares, 'Tamanho fora da tabela');
  if (o.modelo === 'canto') return achar({ '4': 220 }, o.lugares, 'Tamanho fora da tabela');
  const cm = lerMedida(o.largura ?? '');
  if (o.modelo !== 'retratil' || o.lugares !== '2' || !cm) return { centavos: null, motivo: 'Tamanho fora da tabela' };
  if (cm >= 150 && cm <= 180) return { centavos: real(180) };
  if (cm >= 200 && cm <= 250) return { centavos: real(250) };
  return { centavos: null, motivo: 'Medida fora da tabela' };
}
function tapete(o: Record<string, string>): Leitura {
  const [l, c] = [lerMedida(o.largura ?? ''), lerMedida(o.comprimento ?? '')];
  return o.estilo === 'carpete' && l && c ? { centavos: Math.round((l * c * porMetro) / 10_000) } : { centavos: null, motivo: 'Tapete para avaliar' };
}
const leituras: Record<TipoPeca, (o: Record<string, string>) => Leitura> = {
  sofa, tapete,
  colchao: (o) => achar({ solteiro: 120, casal: 160, queen: 180, king: 200 }, o.tamanho, 'Tamanho fora da tabela'),
  poltrona: (o) => achar({ fixa: 60, amamentacao: 100 }, o.modelo, 'Modelo fora da tabela'),
  cadeira: () => ({ centavos: real(35) }),
  banco: (o) => achar({ '5': 180, '7': 220 }, o.veiculo, 'Veículo fora da tabela'),
  cadeirinha: (o) => achar({ carro: 50 }, o.modelo, 'Modelo fora da tabela'),
  puff: () => ({ centavos: null, motivo: 'Valor pelo tamanho' }),
  outro: () => ({ centavos: null, motivo: 'Peça para avaliar' }),
};

/** Estas podem mudar o preço. Não existe taxa pronta: alguém avalia. */
const mudaPreco: Peca['sinais'] = ['urina', 'mofo', 'sujeira'];

function precoDaPeca(p: Peca): ItemDePreco {
  if (naoAtendemos(p)) return { pecaId: p.id, estado: 'indisponivel', centavos: null, motivos: ['Não limpamos tapete peludo'] };
  const { centavos, motivo } = leituras[p.tipo](p.opcoes);
  const motivos = [motivo, p.tipo === 'colchao' && p.opcoes.cabeceira === 'sim' && 'Cabeceira à parte', ...mudaPreco.filter((s) => p.sinais.includes(s)).map((s) => nomeDoSinal[s])].filter((x): x is string => !!x);
  return { pecaId: p.id, estado: motivos.length ? 'analise' : 'preco', centavos: centavos === null ? null : centavos * p.quantidade, motivos };
}

export type Orcamento = { itens: ItemDePreco[]; conhecido: number; completo: boolean };
const somar = (itens: ItemDePreco[]) => itens.reduce((s, x) => s + (x.centavos ?? 0), 0);
/** `conhecido` só é o total quando está `completo`. */
export function orcar(pecas: Peca[]): Orcamento {
  const itens = pecas.map(precoDaPeca);
  return { itens, conhecido: somar(itens), completo: itens.length > 0 && itens.every((x) => x.estado === 'preco') };
}
export function valorDe(pecas: Peca[]): Valor {
  const { itens, conhecido, completo } = orcar(pecas);
  return completo
    ? { tipo: 'definido', centavos: conhecido, origem: 'tabela', subtotal: conhecido, desconto: 0, itens, versao: versaoDaTabela }
    : { tipo: 'sob_consulta', conhecido, itens, versao: versaoDaTabela };
}

export type PrecoDado = number | 'cortesia';
/** A gestão dá preço ao que faltava e diz quais peças entram no combo. */
export function fecharOrcamento(pecas: Peca[], dados: Record<string, PrecoDado>, combo: string[]): ValorDefinido {
  const itens = orcar(pecas).itens.map((x, i): ItemDePreco => {
    const dado = dados[x.pecaId];
    if (dado === undefined && x.estado === 'preco') return x;
    if (dado === 'cortesia' && pecas[i].tipo === 'puff' && pecas.some((p) => p.tipo === 'sofa')) return { ...x, estado: 'cortesia', centavos: 0 };
    if (typeof dado !== 'number' || !Number.isInteger(dado) || dado <= 0 || x.estado === 'indisponivel') throw new ErroApp('VALOR_PENDENTE');
    return { ...x, estado: 'preco', centavos: dado };
  });
  const subtotal = somar(itens);
  const valor: ValorDefinido = { tipo: 'definido', centavos: subtotal, origem: 'gestao', subtotal, desconto: 0, itens, versao: versaoDaTabela };
  return combo.length ? aplicarCombo(valor, pecas, combo) : valor;
}
/** 15% sobre as peças que a gestão marcou, uma vez só. Combo tem pelo menos duas peças. */
export function aplicarCombo(v: ValorDefinido, pecas: Peca[], combo: string[]): ValorDefinido {
  const dentro = v.itens?.filter((x) => combo.includes(x.pecaId) && x.estado === 'preco') ?? [];
  const quantas = pecas.filter((p) => dentro.some((x) => x.pecaId === p.id)).reduce((s, p) => s + p.quantidade, 0);
  if (v.desconto || quantas < 2) throw new ErroApp('MUDANCA_NAO_PERMITIDA');
  const subtotal = v.subtotal ?? v.centavos;
  const desconto = Math.round((somar(dentro) * descontoDoCombo) / 100);
  return { ...v, subtotal, desconto, centavos: subtotal - desconto, combo: dentro.map((x) => x.pecaId) };
}

/** O menor preço da tabela para o tipo. Nulo quando só existe sob consulta. */
export const precoInicial = (tipo: TipoPeca): number | null =>
  ({ sofa: real(160), colchao: real(120), poltrona: real(60), cadeira: real(35), tapete: porMetro, banco: real(180), cadeirinha: real(50), puff: null, outro: null })[tipo];
export const curto = (centavos: number) => formatarReais(centavos).replace(/,00$/, '');
/** "Desde R$ 160", ou "Sob consulta" quando a tabela não tem preço para o tipo. */
export const desde = (tipo: TipoPeca) => { const v = precoInicial(tipo); return v === null ? 'Sob consulta' : `Desde ${curto(v)}${tipo === 'tapete' ? ' o m²' : ''}`; };
