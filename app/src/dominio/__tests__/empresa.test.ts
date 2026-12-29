import { janelasDoDia } from '../agenda';
import { consultarCep } from '../area';
import { novaPeca } from '../catalogo';
import { comboCamaSofa, valorComCombo } from '../combos';
import { configurarEmpresa, empresa, empresaDoSite } from '../empresa';

const padrao = { ...empresa };
const cedo = new Date(2026, 11, 28, 6);
const inicios = (data: string, min: number) => janelasDoDia(data, [], min, cedo).map((j) => j.inicio / 60);

describe('regras do site', () => {
  beforeAll(() => configurarEmpresa(empresaDoSite));
  afterAll(() => configurarEmpresa(padrao));

  it('segunda a sexta das 9h às 16h, sábado das 8h às 12h, domingo fechado', () => {
    expect(inicios('2026-12-29', 60)).toEqual([9, 10, 11, 13, 14]);
    expect(inicios('2027-01-02', 60)).toEqual([8, 9, 10]);
    expect(inicios('2027-01-03', 60)).toEqual([]);
  });
  it('a limpeza termina dentro do expediente', () => {
    expect(inicios('2026-12-29', 150)).toEqual([9, 10, 11]);
    expect(inicios('2027-01-02', 150)).toEqual([8]);
  });
  it('pedido maior que um dia ainda pode começar cedo em dia de semana, nunca no sábado', () => {
    expect(inicios('2026-12-29', 600)).toEqual([9]);
    expect(inicios('2027-01-02', 600)).toEqual([]);
  });
  it('atende as quatro cidades e mais nenhuma', () => {
    expect(consultarCep('59015000')).toEqual({ estado: 'atende', cidade: 'Natal' });
    expect(consultarCep('59150000')).toEqual({ estado: 'atende', cidade: 'Parnamirim' });
    expect(consultarCep('59290000')).toEqual({ estado: 'atende', cidade: 'São Gonçalo do Amarante' });
    expect(consultarCep('59575000')).toEqual({ estado: 'atende', cidade: 'Extremoz' });
    expect(consultarCep('59280000')).toEqual({ estado: 'fora' });
    expect(consultarCep('59600000')).toEqual({ estado: 'fora' });
  });
});

describe('sem configurar, tudo segue como no aplicativo', () => {
  it('horários e área de antes', () => {
    expect(inicios('2026-12-29', 60)).toEqual([8, 10, 13, 15]);
    expect(consultarCep('59150000')).toEqual({ estado: 'confirmar' });
  });
});

describe('combo de preço fechado', () => {
  const pecas = () => comboCamaSofa.pecas.map((p, i) => ({ ...novaPeca(p.tipo, `p${i}`), opcoes: { ...p.opcoes } }));
  it('cama de casal e sofá de 2 lugares: de 320 por 272', () => {
    expect(comboCamaSofa.de).toBe(32000);
    expect(comboCamaSofa.por).toBe(27200);
    expect(valorComCombo(pecas())).toMatchObject({ tipo: 'definido', subtotal: 32000, desconto: 4800, centavos: 27200 });
  });
  it('peça a mais entra pelo preço cheio', () => {
    expect(valorComCombo([...pecas(), { ...novaPeca('cadeira', 'c'), quantidade: 2 }])).toMatchObject({ centavos: 27200 + 7000, desconto: 4800 });
  });
  it('outro tamanho, quantidade ou peça para avaliar não fecha o combo sozinho', () => {
    const [cama, sofa] = pecas();
    expect(valorComCombo([{ ...cama, opcoes: { ...cama.opcoes, tamanho: 'queen' } }, sofa])).toMatchObject({ centavos: 34000, desconto: 0 });
    expect(valorComCombo([cama, { ...sofa, quantidade: 2 }])).toMatchObject({ desconto: 0 });
    expect(valorComCombo([cama, { ...sofa, sinais: ['mofo'] }]).tipo).toBe('sob_consulta');
  });
});
