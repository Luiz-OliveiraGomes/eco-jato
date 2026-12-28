import { dataLocal, ocupacaoDe, somarDias } from '@/dominio/agenda';
import { duracaoMinutos } from '@/dominio/estimativa';
import { diasDeFoto } from '@/dominio/fotos';
import { novaPeca } from '@/dominio/catalogo';
import type { Horario, Papel, Peca, Pedido, Situacao, TipoPeca, Valor } from '@/dominio/tipos';
import type { Banco } from './servidor-demo';

/** Tudo aqui é FICTÍCIO: nomes, ruas, valores e visitas. */
export const pecaDemo = (id: string, tipo: TipoPeca, opcoes: Record<string, string>, mais: Partial<Peca> = {}): Peca => ({
  ...novaPeca(tipo, id), opcoes, ...mais,
});

const caminho: Situacao[] = [
  'enviado', 'em_analise', 'orcamento_enviado', 'confirmado', 'a_caminho', 'no_local', 'em_andamento', 'concluido',
];
const responsavel = (s: Situacao): Papel => {
  if (s === 'enviado' || s === 'confirmado') return 'cliente';
  return s === 'em_analise' || s === 'orcamento_enviado' ? 'gestao' : 'equipe';
};
export const pedidoDemo = (
  agora: Date, n: number, clienteId: string, nome: string, pecas: Peca[], h: Horario, situacao: Situacao,
  valor: Valor = { tipo: 'sob_consulta' }, mais: Partial<Pedido> = {},
): Pedido => ({
  id: `demo-${n}`,
  numero: `ECO-${n}`,
  chave: `demo-${n}`,
  clienteId,
  pecas,
  endereco: { cep: '59000000', rua: 'Rua das Acácias', numero: String(n - 900), complemento: '', bairro: 'Tirol', cidade: 'Natal' },
  contato: { nome, celular: '84900000000' },
  horario: h,
  duracaoMin: duracaoMinutos(pecas),
  valor,
  situacao,
  historico: caminho
    .slice(0, caminho.indexOf(situacao) + 1)
    .map((s) => ({ situacao: s, em: agora.toISOString(), por: responsavel(s) })),
  divergencia: null,
  ajudas: [],
  execucao: { pecasFeitas: [], fotos: [], observacao: '' },
  acoesAplicadas: [],
  fotosVencemEm: somarDias(h.data, diasDeFoto),
  ...mais,
});

export function semente(agora: Date): Banco {
  const hoje = dataLocal(agora);
  const util = (dias: number) => {
    let data = somarDias(hoje, dias);
    const [a, m, d] = data.split('-').map(Number);
    if (new Date(a, m - 1, d).getDay() === 0) data = somarDias(data, 1);
    return data;
  };
  const horario = (data: string, inicio: number): Horario => ({ data, inicio, fim: inicio + 60 });
  const criar = (n: number, clienteId: string, nome: string, pecas: Peca[], h: Horario, situacao: Situacao, valor?: Valor, mais?: Partial<Pedido>) =>
    pedidoDemo(agora, n, clienteId, nome, pecas, h, situacao, valor, mais);
  const sofaFixo = { lugares: '3', modelo: 'fixo', tecido: 'tecido' };

  return {
    proximo: 1006,
    pedidos: [
      criar(1001, 'cliente-demo', 'Marina',
        [pecaDemo('s1', 'sofa', { lugares: '2', modelo: 'fixo', tecido: 'tecido' }, { movelId: 'movel-1' })],
        horario(somarDias(hoje, -95), 600), 'concluido', undefined,
        { execucao: { pecasFeitas: ['s1'], fotos: [], observacao: 'Texto de exemplo da equipe.' } }),
      criar(1002, 'outro-1', 'Rafael', [pecaDemo('s2', 'sofa', sofaFixo)], horario(hoje, 480), 'confirmado'),
      criar(1003, 'outro-2', 'Cecília',
        [pecaDemo('c1', 'colchao', { tamanho: 'queen', cabeceira: 'nao' })], horario(hoje, 780), 'confirmado'),
      criar(1004, 'outro-3', 'Otávio',
        [pecaDemo('t1', 'tapete', { estilo: 'carpete', largura: '2', comprimento: '1,5' }), pecaDemo('p1', 'poltrona', { modelo: 'fixa', tecido: 'couro' }, {
          sinais: ['urina'], semFoto: 'pessoa',
        })],
        horario(util(1), 480), 'enviado'),
      criar(1005, 'outro-4', 'Helena', [pecaDemo('b1', 'banco', { veiculo: '7', tecido: 'tecido' })],
        horario(util(2), 780), 'em_analise'),
    ],
    bloqueios: [ocupacaoDe(horario(util(3), 480), 480), ocupacaoDe(horario(util(4), 480), 120)],
    moveis: [{ id: 'movel-1', clienteId: 'cliente-demo', apelido: 'Sofá da sala', tipo: 'sofa', opcoes: { lugares: '2', modelo: 'fixo', tecido: 'tecido' } }],
  };
}
