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
  endereco: { cep: '59000000', rua: 'Rua de Exemplo', numero: String(n - 900), complemento: '', bairro: 'Bairro Exemplo', cidade: 'Natal' },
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
  const exemplo = (centavos: number): Valor => ({ tipo: 'definido', centavos, origem: 'exemplo' });
  const sofaFixo = { lugares: '3', modelo: 'fixo', tecido: 'tecido' };

  return {
    proximo: 1006,
    pedidos: [
      criar(1001, 'cliente-demo', 'Cliente Exemplo',
        [pecaDemo('s1', 'sofa', { lugares: '2', modelo: 'fixo', tecido: 'tecido' }, { movelId: 'movel-1' })],
        horario(somarDias(hoje, -95), 600), 'concluido', exemplo(11100),
        { execucao: { pecasFeitas: ['s1'], fotos: [], observacao: 'Texto de exemplo da equipe.' } }),
      criar(1002, 'outro-1', 'Pessoa Exemplo A', [pecaDemo('s2', 'sofa', sofaFixo)], horario(hoje, 480), 'confirmado', exemplo(12200)),
      criar(1003, 'outro-2', 'Pessoa Exemplo B',
        [pecaDemo('c1', 'colchao', { tamanho: 'queen', lados: '1' })], horario(hoje, 780), 'confirmado', exemplo(8800)),
      criar(1004, 'outro-3', 'Pessoa Exemplo C',
        [pecaDemo('t1', 'tapete', { tamanho: 'medio' }), pecaDemo('p1', 'poltrona', { modelo: 'fixa', tecido: 'couro' }, {
          sinais: ['mancha'], semFoto: 'pessoa',
        })],
        horario(util(1), 480), 'enviado'),
      criar(1005, 'outro-4', 'Pessoa Exemplo D', [pecaDemo('b1', 'banco', { parte: 'todos', tecido: 'tecido' })],
        horario(util(2), 780), 'em_analise'),
    ],
    bloqueios: [ocupacaoDe(horario(util(3), 480), 480), ocupacaoDe(horario(util(4), 480), 120)],
    moveis: [{ id: 'movel-1', clienteId: 'cliente-demo', apelido: 'Sofá da sala', tipo: 'sofa', opcoes: { lugares: '2', modelo: 'fixo', tecido: 'tecido' } }],
  };
}
