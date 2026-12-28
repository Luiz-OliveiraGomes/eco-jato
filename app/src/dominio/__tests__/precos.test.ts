import { descreverPeca, faltaEscolher, lerMedida, naoAtendemos, novaPeca } from '@/dominio/catalogo';
import { aplicarCombo, fecharOrcamento, orcar, precoInicial, valorDe } from '@/dominio/precos';
import { proximaEtapa } from '@/dominio/rascunho';
import type { Peca, TipoPeca } from '@/dominio/tipos';
import { rascunhoPronto } from './exemplos';

let n = 0;
const peca = (tipo: TipoPeca, opcoes: Record<string, string> = {}, mais: Partial<Peca> = {}): Peca => ({ ...novaPeca(tipo, `x${++n}`), opcoes, ...mais });
const preco = (...p: Peca[]) => { const o = orcar(p); return o.completo ? o.conhecido / 100 : null; };
const simples = (lugares: string) => peca('sofa', { modelo: 'fixo', lugares });
const retratil = (largura: string, lugares = '2') => peca('sofa', { modelo: 'retratil', lugares, largura });

test('a tabela informada pelo sócio', () => {
  expect([simples('2'), simples('3'), peca('sofa', { modelo: 'canto', lugares: '4' })].map((p) => preco(p))).toEqual([160, 180, 220]);
  expect(['solteiro', 'casal', 'queen', 'king'].map((tamanho) => preco(peca('colchao', { tamanho, cabeceira: 'nao' })))).toEqual([120, 160, 180, 200]);
  expect([peca('poltrona', { modelo: 'fixa' }), peca('poltrona', { modelo: 'amamentacao' }), peca('cadeira'), peca('cadeirinha', { modelo: 'carro' })].map((p) => preco(p))).toEqual([60, 100, 35, 50]);
  expect(['5', '7'].map((veiculo) => preco(peca('banco', { veiculo })))).toEqual([180, 220]);
});
test('retrátil: limites entram na faixa e o vão entre elas vai para avaliação', () => {
  expect(['1,50', '1,80', '2,00', '2,20', '2,5'].map((m) => preco(retratil(m)))).toEqual([180, 180, 250, 250, 250]);
  expect(['1,49', '1,81', '1,90', '1,99', '2,51'].map((m) => preco(retratil(m)))).toEqual([null, null, null, null, null]);
  expect(preco(retratil('2,20', '3'))).toBeNull();
});
test('fora da tabela não usa o preço mais parecido', () => {
  for (const p of [simples('4'), simples('5'), peca('sofa', { modelo: 'canto', lugares: '3' }), peca('poltrona', { modelo: 'reclinavel' }), peca('banco', { veiculo: 'outro' }), peca('cadeirinha', { modelo: 'carrinho' }), peca('outro', {}, { descricao: 'Banqueta' })]) {
    expect(orcar([p])).toMatchObject({ completo: false, conhecido: 0, itens: [{ estado: 'analise', centavos: null }] });
  }
});
test('tapete estilo carpete é largura vezes comprimento', () => {
  expect(preco(peca('tapete', { estilo: 'carpete', largura: '2', comprimento: '1,5' }))).toBe(90);
  expect(preco(peca('tapete', { estilo: 'outro', largura: '2', comprimento: '1,5' }))).toBeNull();
});
test('tapete peludo: avisa sem pedir medida e segue com as outras peças', () => {
  const peludo = peca('tapete', { estilo: 'peludo' });
  expect(naoAtendemos(peludo)).toBe(true);
  expect(faltaEscolher(peludo)).toEqual([]);
  expect(orcar([peludo]).itens[0].estado).toBe('indisponivel');
  expect(proximaEtapa(rascunhoPronto({ pecas: [simples('2'), peludo] }))).toBe('pecas');
  expect(proximaEtapa(rascunhoPronto({ pecas: [peca('sofa', { modelo: 'fixo', lugares: '2', tecido: 'tecido' })] }))).not.toBe('pecas');
});
test('quatro cadeiras somam 140 sem desconto sozinho, e uma só não é barrada', () => {
  expect(preco(peca('cadeira', {}, { quantidade: 4 }))).toBe(140);
  expect(preco(peca('cadeira'))).toBe(35);
});
test('cabeceira mantém o preço do colchão como parte conhecida', () => {
  const o = orcar([peca('colchao', { tamanho: 'queen', cabeceira: 'sim' })]);
  expect(o).toMatchObject({ completo: false, conhecido: 18000, itens: [{ estado: 'analise', centavos: 18000, motivos: ['Cabeceira à parte'] }] });
});
test('urina de pet e puff: 180 de referência, sem total', () => {
  const pecas = [peca('sofa', { modelo: 'fixo', lugares: '3' }, { sinais: ['urina', 'mofo'] }), peca('puff', { tamanho: 'medio' })];
  expect(orcar(pecas)).toMatchObject({ completo: false, conhecido: 18000 });
  expect(orcar(pecas).itens[0].motivos).toEqual(['Urina de pet', 'Mofo']);
  expect(valorDe(pecas)).toMatchObject({ tipo: 'sob_consulta', conhecido: 18000 });
});
test('mancha comum e rasgo não mudam o preço da tabela', () => {
  expect(preco(peca('sofa', { modelo: 'fixo', lugares: '2' }, { sinais: ['mancha', 'dano'] }))).toBe(160);
});
test('combo só com confirmação e só sobre as peças marcadas', () => {
  const a = [simples('2'), peca('colchao', { tamanho: 'casal', cabeceira: 'nao' })];
  expect(valorDe(a)).toMatchObject({ tipo: 'definido', centavos: 32000, desconto: 0, origem: 'tabela' });
  expect(fecharOrcamento(a, {}, a.map((p) => p.id))).toMatchObject({ subtotal: 32000, desconto: 4800, centavos: 27200 });
  const b = [retratil('2,20'), peca('poltrona', { modelo: 'fixa' })];
  expect(fecharOrcamento(b, {}, b.map((p) => p.id))).toMatchObject({ subtotal: 31000, desconto: 4650, centavos: 26350 });
  const c = [...a, peca('cadeira')];
  expect(fecharOrcamento(c, {}, [a[0].id, a[1].id])).toMatchObject({ subtotal: 35500, desconto: 4800, centavos: 30700 });
  expect(() => fecharOrcamento(a, {}, [a[0].id])).toThrow();
});
test('combo depois do valor pronto entra uma vez só', () => {
  const a = [simples('2'), simples('3')];
  const v = valorDe(a);
  if (v.tipo !== 'definido') throw new Error();
  const com = aplicarCombo(v, a, a.map((p) => p.id));
  expect(com).toMatchObject({ centavos: 28900, desconto: 5100, subtotal: 34000 });
  expect(() => aplicarCombo(com, a, a.map((p) => p.id))).toThrow();
});
test('a gestão fecha o que estava pendente; cortesia só de puff junto com sofá', () => {
  const s = simples('3'), puff = peca('puff', { tamanho: 'pequeno' });
  expect(() => fecharOrcamento([s, puff], {}, [])).toThrow();
  expect(fecharOrcamento([s, puff], { [puff.id]: 'cortesia' }, [])).toMatchObject({ centavos: 18000, origem: 'gestao', itens: [{ estado: 'preco' }, { estado: 'cortesia', centavos: 0 }] });
  expect(fecharOrcamento([s, puff], { [puff.id]: 4000 }, [])).toMatchObject({ centavos: 22000 });
  expect(() => fecharOrcamento([puff], { [puff.id]: 'cortesia' }, [])).toThrow();
  expect(() => fecharOrcamento([s, puff], { [s.id]: 'cortesia', [puff.id]: 1 }, [])).toThrow();
});
test('o valor guarda a versão da tabela', () => {
  expect(valorDe([simples('2')])).toMatchObject({ versao: '2026-12-27' });
});
test('medidas em metros, com vírgula ou ponto', () => {
  expect(['2,20', '2.2', '2', '1,5 m', '', 'abc', '0', '220'].map(lerMedida)).toEqual([220, 220, 200, 150, null, null, null, null]);
});
test('só pede a medida quando ela muda o preço', () => {
  expect(faltaEscolher(simples('2'))).toEqual(['tecido']);
  expect(faltaEscolher(peca('sofa', { modelo: 'retratil', lugares: '2', tecido: 'tecido' }))).toEqual(['largura']);
  expect(faltaEscolher(peca('tapete', { estilo: 'carpete', largura: '2' }))).toEqual(['comprimento']);
});
test('descreve a peça com medida e cabeceira', () => {
  expect(descreverPeca(retratil('2,2'))).toBe('Sofá retrátil, 2 lugares, 2,20 m');
  expect(descreverPeca(peca('tapete', { estilo: 'carpete', largura: '2', comprimento: '1,5' }))).toBe('Tapete, estilo carpete, 2,00 × 1,50 m');
  expect(descreverPeca(peca('colchao', { tamanho: 'queen', cabeceira: 'sim' }))).toBe('Colchão, queen, com cabeceira');
});
test('a partir de', () => {
  expect(precoInicial('sofa')).toBe(16000);
  expect(precoInicial('puff')).toBeNull();
});
