import { pecaDemo, pedidoDemo, semente } from '@/dados/semente';
import { dataLocal, somarDias } from '@/dominio/agenda';
import type { Horario, Peca, Pedido, Situacao, TipoPeca } from '@/dominio/tipos';
import { financeiroVazio, type Cobranca, type Financeiro } from '@/financeiro/tipos';
import { acharBairro, calcularCondicoes, distanciaKm, precoDasPecas } from '../dominio/regras';
import type { Atribuicao, Avaliacao, Mundo, Parceiro, SituacaoCadastro, Trabalho, Vez } from '../dominio/tipos';

/** Tudo aqui é FICTÍCIO: nomes, áreas, preços, notas e visitas. Nenhum corresponde a uma pessoa. */
type Linha = [id: string, nome: string, bairro: string, cidade: string, alcanceKm: number, especialidades: string, fator: number, notaMedia: number, servicos: number, dias: string, inicio: number, fim: number, sobre: string];
const nomes: Record<string, TipoPeca> = { s: 'sofa', c: 'colchao', p: 'poltrona', t: 'tapete', b: 'banco', k: 'cadeirinha', o: 'outro' };
const linhas: Linha[] = [
  ['lia', 'Lia Maresia', 'Capim Macio', 'Natal', 7, 'scpt', 1, 4.9, 128, '123456', 480, 1080, 'Sofás claros e tecidos delicados.'],
  ['davi', 'Davi Coqueiral', 'Ponta Negra', 'Natal', 6, 'scpk', 1.1, 4.8, 96, '12345', 480, 1080, 'Limpeza a seco e secagem rápida.'],
  ['nina', 'Nina Duna', 'Neópolis', 'Natal', 7, 'spbk', 0.95, 4.7, 74, '123456', 480, 840, 'Carros de família e cadeirinhas.'],
  ['caio', 'Caio Brisa', 'Candelária', 'Natal', 6, 'sct', 1.05, 4.6, 61, '23456', 600, 1080, 'Tapetes grandes e colchões.'],
  ['iara', 'Iara Falésia', 'Lagoa Nova', 'Natal', 8, 'scptbko', 1.15, 5, 143, '12345', 480, 1080, 'Atende todas as peças.'],
  ['teo', 'Téo Jangada', 'Tirol', 'Natal', 6, 'spt', 1.2, 4.9, 87, '1234', 780, 1080, 'Couro e veludo.'],
  ['bento', 'Bento Cajueiro', 'Alecrim', 'Natal', 7, 'scb', 0.85, 4.4, 52, '123456', 480, 1080, 'Preço direto e pontualidade.'],
  ['luna', 'Luna Potiguar', 'Petrópolis', 'Natal', 6, 'spo', 1.25, 4.8, 39, '2345', 600, 960, 'Peças antigas e de design.'],
  ['raul', 'Raul Maré', 'Potengi', 'Natal', 8, 'scpk', 0.8, 4.3, 45, '123456', 480, 1080, 'Zona Norte inteira.'],
  ['jade', 'Jade Restinga', 'Redinha', 'Natal', 8, 'scb', 0.85, 0, 0, '123456', 480, 1080, 'Começando agora, com equipamento novo.'],
  ['ravi', 'Ravi Pitangueira', 'Nova Parnamirim', 'Parnamirim', 7, 'scpt', 0.95, 4.7, 110, '123456', 480, 1080, 'Condomínios e apartamentos.'],
  ['cora', 'Cora Salina', 'Centro', 'Parnamirim', 9, 'scbk', 0.9, 4.5, 66, '12345', 480, 1080, 'Bancos de carro e sofás.'],
  ['enzo', 'Enzo Farol', 'Emaús', 'Parnamirim', 7, 'stp', 0.9, 4.2, 28, '3456', 780, 1080, 'Tardes e sábados.'],
  ['mila', 'Mila Algodão', 'Pium', 'Parnamirim', 9, 'sco', 1, 0, 2, '456', 480, 1080, 'Casas de praia.'],
  ['otto', 'Otto Ribeira', 'Amarante', 'São Gonçalo do Amarante', 9, 'scpt', 0.8, 4.6, 33, '123456', 480, 1080, 'São Gonçalo e região.'],
  ['dara', 'Dara Sereno', 'Capim Macio', 'Natal', 5, 'ck', 1, 4.9, 57, '12345', 480, 780, 'Colchões e quartos de bebê.'],
  ['igor', 'Igor Vento', 'Lagoa Nova', 'Natal', 7, 'spt', 0.9, 4.1, 19, '123456', 600, 1080, 'Sofás de sala e poltronas.'],
  ['flora', 'Flora Umbu', 'Neópolis', 'Natal', 6, 'sp', 0.95, 0, 0, '12345', 480, 1080, 'Sofás e poltronas.'],
  ['zeca', 'Zeca Mangue', 'Golandim', 'São Gonçalo do Amarante', 7, 'sb', 0.85, 0, 0, '123456', 480, 1080, 'Carros e sofás.'],
  ['maia', 'Maia Lagoa', 'Tirol', 'Natal', 6, 'scp', 1, 3.6, 24, '12345', 480, 1080, 'Sofás e colchões.'],
];
const situacoes: Record<string, [SituacaoCadastro, string | null]> = {
  flora: ['em_analise', null], zeca: ['em_analise', null], maia: ['suspenso', 'Revisão de duas reclamações'],
};
const elogios: [string, string][] = [
  ['Chegou na janela combinada.', 'Pontual'], ['Explicou tudo antes de começar.', 'Explicou bem'],
  ['Deixou a sala arrumada.', 'Cuidado'], ['O tecido ficou macio.', 'Bom resultado'],
];
const titulos: Record<TipoPeca, string> = {
  sofa: 'Sofá', colchao: 'Colchão', poltrona: 'Poltrona', tapete: 'Tapete', banco: 'Banco de carro', cadeirinha: 'Cadeirinha', outro: 'Outra peça',
};

export function parceirosDeExemplo(hoje: string): Parceiro[] {
  return linhas.map(([id, nome, bairro, cidade, alcanceKm, esp, fator, nota, servicos, dias, inicio, fim, sobre], i) => {
    const local = acharBairro(bairro, cidade)!;
    const especialidades = [...esp].map((x) => nomes[x]);
    const total = nota ? Math.max(3, Math.round(servicos * 0.6)) : 0;
    const avaliacoes = Array.from({ length: Math.min(total, 4) }, (_, n): Avaliacao => ({
      id: `${id}-a${n}`, nota: nota < 4.5 && n === 1 ? 4 : 5, marcas: [elogios[(i + n) % 4][1]], texto: elogios[(i + n) % 4][0],
      em: somarDias(hoje, -(n * 9 + 3 + i)), autor: `Cliente ${'ABCD'[n]}`, pecas: titulos[especialidades[n % especialidades.length]],
    }));
    const [situacao, motivo] = situacoes[id] ?? ['aprovado', null];
    return {
      id, nome, sobre, cor: i % 6, bairro: local.nome, x: local.x, y: local.y, alcanceKm, especialidades,
      equipamentos: ['Extratora', ...(i % 2 ? ['Secador'] : ['Vapor']), 'Produto neutro'], fator,
      disponibilidade: { dias: [...dias].map(Number), inicio, fim, bloqueios: [] },
      pausado: id === 'igor', situacao, motivo, servicos, resumo: { soma: Math.round(nota * total), total }, avaliacoes,
      portfolio: servicos > 5 ? especialidades.slice(0, 4).map((tipo): Trabalho => ({ id: `${id}-${tipo}`, tipo, titulo: titulos[tipo] })) : [],
      indicadores: { convites: Math.round(servicos * 1.2), aceitos: servicos, visitas: servicos, pontuais: Math.round(servicos * (0.88 + (i % 5) * 0.025)), retornos: Math.round(servicos * 0.03) },
    };
  });
}

/** Conta, limites e tarifa FICTÍCIOS. Nenhum corresponde a um banco ou provedor. */
export const financeiroDeExemplo = (): Financeiro => ({
  ...financeiroVazio(),
  contas: { lia: { titular: 'Lia Maresia', instituicao: 'Banco Maré', chave: '•••• 1234', verificada: true } },
  regras: { minimo: 1000, maximo: 500000, tarifa: 0, tarifaPorFora: false },
});

export function sementeParceiros(agora: Date): Mundo {
  const base = semente(agora);
  const hoje = dataLocal(agora);
  const parceiros = parceirosDeExemplo(hoje);
  const atribuicoes: Record<string, Atribuicao> = {};
  const pct = 20;
  const util = (dias: number) => {
    const data = somarDias(hoje, dias);
    const [a, m, d] = data.split('-').map(Number);
    return new Date(a, m - 1, d).getDay() === 0 ? somarDias(data, dias < 0 ? -1 : 1) : data;
  };
  const sofa = (id: string, lugares = '3') => pecaDemo(id, 'sofa', { lugares, modelo: 'fixo', tecido: 'tecido' });
  const colchao = (id: string) => pecaDemo(id, 'colchao', { tamanho: 'queen', lados: '1' });
  const poltrona = (id: string) => pecaDemo(id, 'poltrona', { modelo: 'fixa', tecido: 'tecido' });

  const criar = (n: number, cliente: string, bairro: string, pecas: Peca[], data: string, inicio: number, situacao: Situacao, quem: string | null, vez: Vez, mais: Partial<Atribuicao> = {}): Pedido => {
    const q = parceiros.find((x) => x.id === quem);
    const local = acharBairro(bairro)!;
    const horario: Horario = { data, inicio, fim: inicio + 60 };
    const valor = precoDasPecas(pecas, q?.fator ?? 1);
    const p = pedidoDemo(agora, n, `outro-p${n}`, cliente, pecas, horario, situacao, { tipo: 'definido', centavos: valor, origem: 'exemplo' });
    p.endereco = { ...p.endereco, bairro: local.nome, cidade: local.cidade };
    if (situacao === 'concluido') p.execucao = { ...p.execucao, pecasFeitas: pecas.map((x) => x.id) };
    const condicoes = q ? calcularCondicoes(valor, pct, distanciaKm(q, local), pecas, p.duracaoMin) : null;
    const aceito = q && vez !== 'parceiro';
    atribuicoes[p.id] = {
      pedidoId: p.id, modo: 'escolhido', vez, parceiroId: aceito ? q.id : null, condicoes: aceito ? condicoes : null, avaliacao: null, pago: false,
      convites: q && condicoes ? [{
        id: `conv-${n}`, parceiroId: q.id, tipo: 'novo', origem: 'cliente', horario, condicoes, criadoEm: agora.toISOString(),
        venceEm: new Date(agora.getTime() + 24 * 3_600_000).toISOString(), estado: aceito ? 'aceito' : 'aberto', motivo: null,
      }] : [],
      linha: [{ em: agora.toISOString(), por: 'sistema', texto: q ? (aceito ? `${q.nome} aceitou` : `Convite enviado a ${q.nome}`) : 'Procurando com a gestão' }],
      ...mais,
    };
    return p;
  };

  const pedidos = [
    criar(1010, 'Bianca', 'Ponta Negra', [sofa('l1')], util(-20), 480, 'concluido', 'lia', 'encerrado', { pago: true }),
    criar(1011, 'Heitor', 'Neópolis', [sofa('l2', '4'), poltrona('l3')], util(-13), 780, 'concluido', 'lia', 'encerrado', { pago: true }),
    criar(1012, 'Lívia', 'Candelária', [colchao('l4')], util(-6), 600, 'concluido', 'lia', 'encerrado'),
    criar(1013, 'Murilo', 'Capim Macio', [sofa('l5')], util(-4), 480, 'concluido', 'lia', 'encerrado'),
    criar(1014, 'Alice', 'Tirol', [poltrona('l6'), poltrona('l7')], util(-3), 900, 'concluido', 'teo', 'encerrado'),
    criar(1015, 'Samuel', 'Lagoa Nova', [colchao('l8')], util(2), 480, 'confirmado', 'lia', 'confirmado'),
    criar(1016, 'Noemi', 'Potengi', [sofa('l9')], util(1), 600, 'confirmado', 'raul', 'confirmado'),
    criar(1017, 'Vicente', 'Ponta Negra', [sofa('l10', '2')], util(4), 780, 'enviado', 'lia', 'parceiro'),
    criar(1018, 'Clara', 'Regomoleiro', [pecaDemo('l11', 'tapete', { tamanho: 'grande' })], util(3), 780, 'enviado', null, 'gestao_distribuir', { modo: 'eco' }),
  ];
  const paga = (n: number, liberada: boolean): [string, Cobranca] => {
    const p = pedidos.find((x) => x.id === `demo-${n}`)!;
    const em = `${p.horario.data}T15:00:00.000Z`;
    return [p.id, {
      id: `cob-${p.id}`, pedidoId: p.id, centavos: p.valor.tipo === 'definido' ? p.valor.centavos : 0, estado: 'recebida', meio: 'pix', tarifa: 199,
      criadaEm: em, recebidaEm: em, liberadaEm: liberada ? em : null, previstaPara: liberada ? null : util(1), devolvido: 0,
    }];
  };
  return {
    ...base,
    pedidos: [...base.pedidos, ...pedidos],
    proximo: 1020,
    financeiro: { ...financeiroDeExemplo(), cobrancas: Object.fromEntries([paga(1012, true), paga(1013, false), paga(1014, true)]), anteriores: ['demo-1001'] },
    rede: {
      parceiros, atribuicoes, comissaoPct: pct, ajustes: [],
      ocorrencias: [{ id: 'oc-1', tipo: 'garantia', pedidoId: 'demo-1014', parceiroId: 'teo', texto: 'Uma mancha voltou depois de secar.', em: agora.toISOString(), decisao: null }],
    },
  };
}
