import { sofa, poltrona } from '@/dominio/__tests__/exemplos';
import { bairros } from '../dados/bairros';
import { parceirosDeExemplo } from '../dados/semente';
import { textoDoPrazo } from '../dominio/nomes';
import { buscar, quantosFiltros, semFiltros, type Profissional } from '../dominio/busca';
import { acharBairro, calcularCondicoes, cobre, diasDoParceiro, distanciaKm, naoServePor, precoDasPecas, proximaDoCadastro, textoDaNota } from '../dominio/regras';

const gente = parceirosDeExemplo('2026-12-28');
const agora = new Date(2026, 11, 28, 9, 0);

test('a conta mostrada ao parceiro fecha centavo por centavo', () => {
  const c = calcularCondicoes(22000, 20, 5, [sofa()], 90);
  expect(c).toMatchObject({ comissao: 4400, repasse: 17600, deslocamento: 850, insumos: 1400, liquido: 15350, estradaMin: 24 });
  expect(c.bruto - c.comissao - c.deslocamento - c.insumos).toBe(c.liquido);
  expect(c.porHora).toBe(Math.round(15350 / (114 / 60)));
});

test('preço fictício soma peças, quantidade, mancha e fator', () => {
  expect(precoDasPecas([sofa()])).toBe(22000);
  expect(precoDasPecas([sofa({ sinais: ['mancha'] })])).toBe(24500);
  expect(precoDasPecas([sofa(), poltrona({ quantidade: 2 })])).toBe(36000);
  expect(precoDasPecas([sofa()], 1.1)).toBe(24000);
});

test('bairro é achado sem acento e a cidade desempata', () => {
  expect(acharBairro('neopolis')?.nome).toBe('Neópolis');
  expect(acharBairro('Centro', 'Parnamirim')?.cidade).toBe('Parnamirim');
  expect(acharBairro('Bairro Exemplo')).toBeNull();
});

test('distância cresce com o mapa e a cobertura respeita o alcance', () => {
  const lia = gente.find((p) => p.id === 'lia')!;
  // Mesmo bairro ainda tem trânsito e combustível.
  expect(distanciaKm(lia, lia)).toBe(1.2);
  expect(distanciaKm(lia, acharBairro('Ponta Negra')!)).toBeCloseTo(5.1, 0);
  expect(cobre(lia, acharBairro('Ponta Negra')!)).toBe(true);
  expect(cobre(lia, acharBairro('Redinha')!)).toBe(false);
});

test('escolha feita antes do pedido confere bairro e peças', () => {
  const lia = gente.find((p) => p.id === 'lia')!;
  const em = (bairro: string) => ({ bairro, cidade: 'Natal' });
  expect(naoServePor(lia, em('Ponta Negra'), [sofa()])).toBeNull();
  expect(naoServePor(lia, em('Redinha'), [sofa()])).toBe('bairro');
  expect(naoServePor({ ...lia, especialidades: ['tapete'] }, em('Ponta Negra'), [sofa()])).toBe('pecas');
  // Sem bairro no pedido ainda não há como conferir a área.
  expect(naoServePor(lia, em(''), [sofa()])).toBeNull();
});

test('agenda respeita dias, turno, bloqueio e estrada entre visitas', () => {
  const nina = gente.find((p) => p.id === 'nina')!;
  const terca = (r: Parameters<typeof diasDoParceiro>[1]) => diasDoParceiro(nina, r, 60, agora).find((d) => d.data === '2026-12-29')!.janelas.map((j) => j.inicio);
  expect(terca([])).toEqual([480, 600, 780]);
  expect(terca([{ data: '2026-12-29', inicio: 450, fim: 630 }])).toEqual([780]);
});

test('a base tem gente bastante e variada, só com bairros do mapa', () => {
  const ativos = gente.filter((p) => p.situacao === 'aprovado');
  expect(ativos.length).toBeGreaterThanOrEqual(15);
  expect(new Set(gente.map((p) => p.nome)).size).toBe(gente.length);
  expect(new Set(ativos.map((p) => p.fator)).size).toBeGreaterThan(5);
  for (const p of gente) expect(bairros.some((b) => b.nome === p.bairro)).toBe(true);
});

const pro = (mais: Partial<Profissional>): Profissional => ({
  ...gente[0], km: 3, atendeArea: true, atendePecas: true, centavos: 22000,
  proxima: { data: '2026-12-29', inicio: 480, fim: 540 }, dias: [{ data: '2026-12-29', janelas: [{ data: '2026-12-29', inicio: 480, fim: 540 }] }], ...mais,
});
test('vazio diz o motivo certo', () => {
  expect(buscar([pro({ atendeArea: false })], semFiltros).vazio).toBe('sem_cobertura');
  expect(buscar([pro({ atendePecas: false })], semFiltros).vazio).toBe('ninguem_faz_tudo');
  expect(buscar([pro({ proxima: null, dias: [] })], semFiltros).vazio).toBe('agenda_cheia');
  expect(buscar([pro({})], { ...semFiltros, turno: 'tarde' }).vazio).toBe('filtros');
});
test('filtros combinam e quem é novo não some por falta de nota', () => {
  const novo = pro({ id: 'novo', servicos: 0, resumo: { soma: 0, total: 0 }, km: 3.5 });
  expect(buscar([pro({}), novo], semFiltros).lista.map((p) => p.id)).toEqual(['novo', 'lia']);
  expect(buscar([pro({}), novo], { ...semFiltros, notaMin: 4.5 }).lista.map((p) => p.id)).toEqual(['lia']);
  expect(buscar([pro({}), novo], { ...semFiltros, kmMax: 3 }).lista.map((p) => p.id)).toEqual(['lia']);
  expect(quantosFiltros({ ...semFiltros, kmMax: 3, turno: 'tarde' })).toBe(2);
  expect(textoDaNota(null)).toBe('Novo');
});
test('cadastro aponta a próxima parte que falta', () => {
  const d = { dias: [1], inicio: 480, fim: 1080, bloqueios: [] };
  expect(proximaDoCadastro({ nome: '', especialidades: [], bairro: '', disponibilidade: d })).toBe('perfil');
  expect(proximaDoCadastro({ nome: 'Ana Teste', especialidades: ['sofa'], bairro: '', disponibilidade: d })).toBe('area');
  expect(proximaDoCadastro({ nome: 'Ana Teste', especialidades: ['sofa'], bairro: 'Tirol', disponibilidade: { ...d, dias: [] } })).toBe('agenda');
  expect(proximaDoCadastro({ nome: 'Ana Teste', especialidades: ['sofa'], bairro: 'Tirol', disponibilidade: d })).toBe('revisao');
});

test('prazo do convite diz o dia quando não é hoje', () => {
  const em = (h: number) => new Date(agora.getTime() + h * 3600000).toISOString();
  expect(textoDoPrazo(em(0.5), agora)).toBe('Responda em 30 min');
  expect(textoDoPrazo(em(5), agora)).toBe('Até hoje, 14h00');
  expect(textoDoPrazo(em(24), agora)).toBe('Até amanhã, 9h00');
  expect(textoDoPrazo(em(-1), agora)).toBe('Prazo encerrado');
});
