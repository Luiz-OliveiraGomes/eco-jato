import type { Endereco, Peca, Pedido, Rascunho } from '@/dominio/tipos';

export const sofa = (mais: Partial<Peca> = {}): Peca => ({
  id: 'p1',
  tipo: 'sofa',
  opcoes: { lugares: '2', modelo: 'retratil', largura: '2,20', tecido: 'tecido' },
  quantidade: 1,
  sinais: [],
  fotos: [],
  semFoto: null,
  descricao: '',
  movelId: null,
  ...mais,
});

export const poltrona = (mais: Partial<Peca> = {}): Peca => ({
  ...sofa(),
  id: 'p2',
  tipo: 'poltrona',
  opcoes: { modelo: 'fixa', tecido: 'tecido' },
  ...mais,
});

export const endereco: Endereco = {
  cep: '59000000',
  rua: 'Rua de Exemplo',
  numero: '100',
  complemento: '',
  bairro: 'Bairro Exemplo',
  cidade: 'Natal',
};

export const contato = { nome: 'Cliente Exemplo', celular: '84900000000' };

export const rascunhoPronto = (mais: Partial<Rascunho> = {}): Rascunho => ({
  chave: 'chave-1',
  pecas: [sofa(), poltrona()],
  endereco,
  contato,
  horario: { data: '2026-12-29', inicio: 480, fim: 540 },
  envio: 'nenhum',
  ...mais,
});

export const pedido = (mais: Partial<Pedido> = {}): Pedido => ({
  id: 'ped-1',
  numero: 'ECO-1001',
  chave: 'chave-1',
  clienteId: 'cliente-demo',
  pecas: [sofa(), poltrona()],
  endereco,
  contato,
  horario: { data: '2026-12-29', inicio: 480, fim: 540 },
  duracaoMin: 120,
  valor: { tipo: 'sob_consulta' },
  situacao: 'enviado',
  historico: [{ situacao: 'enviado', em: '2026-12-27T12:00:00.000Z', por: 'cliente' }],
  divergencia: null,
  ajudas: [],
  execucao: { pecasFeitas: [], fotos: [], observacao: '' },
  acoesAplicadas: [],
  fotosVencemEm: '2027-01-26',
  ...mais,
});
