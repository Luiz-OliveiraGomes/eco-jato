import {
  duplicadaDe, guardarPeca, mudarQuantidade, perderHorario, proximaEtapa, removerPeca, validarContato,
} from '@/dominio/rascunho';
import { rascunhoPronto, sofa } from './exemplos';

test('indica a primeira etapa que falta, na ordem do pedido', () => {
  const r = rascunhoPronto();
  expect(proximaEtapa({ ...r, pecas: [] })).toBe('pecas');
  expect(proximaEtapa({ ...r, endereco: { ...r.endereco, cep: '' } })).toBe('local');
  expect(proximaEtapa({ ...r, horario: null })).toBe('horario');
  expect(proximaEtapa({ ...r, contato: { nome: '', celular: '' } })).toBe('contato');
  expect(proximaEtapa(r)).toBe('revisao');
});

test('mancha sem foto só avança quando a pessoa escolhe outra saída', () => {
  const comMancha = rascunhoPronto({ pecas: [sofa({ sinais: ['mancha'] })] });
  expect(proximaEtapa(comMancha)).toBe('fotos');
  expect(proximaEtapa({ ...comMancha, pecas: [sofa({ sinais: ['mancha'], semFoto: 'pessoa' })] })).toBe('revisao');
  expect(proximaEtapa({ ...comMancha, pecas: [sofa({ sinais: ['mancha'], semFoto: 'descrever' })] })).toBe('fotos');
  expect(
    proximaEtapa({ ...comMancha, pecas: [sofa({ sinais: ['mancha'], semFoto: 'descrever', descricao: 'Café no braço' })] }),
  ).toBe('revisao');
});

test('corrigir a quantidade preserva o resto do pedido', () => {
  const r = rascunhoPronto();
  const novo = mudarQuantidade(r, 'p2', 2);
  expect(novo.pecas[1].quantidade).toBe(2);
  expect(novo.horario).toEqual(r.horario);
  expect(novo.contato).toEqual(r.contato);
  expect(novo.pecas[0]).toEqual(r.pecas[0]);
});

test('quantidade fica entre 1 e 20', () => {
  expect(mudarQuantidade(rascunhoPronto(), 'p1', 0).pecas[0].quantidade).toBe(1);
  expect(mudarQuantidade(rascunhoPronto(), 'p1', 99).pecas[0].quantidade).toBe(20);
});

test('guardar uma peça que já existe edita no mesmo lugar', () => {
  const novo = guardarPeca(rascunhoPronto(), sofa({ quantidade: 3 }));
  expect(novo.pecas.map((p) => p.id)).toEqual(['p1', 'p2']);
  expect(novo.pecas[0].quantidade).toBe(3);
  expect(removerPeca(novo, 'p1').pecas.map((p) => p.id)).toEqual(['p2']);
});

test('perder o horário apaga só o horário', () => {
  const r = rascunhoPronto();
  expect(perderHorario(r)).toEqual({ ...r, horario: null });
});

test('mudar o pedido depois de um envio que chegou não vale como novo pedido', () => {
  const r = rascunhoPronto();
  expect(duplicadaDe(r, r)).toBe(true);
  expect(duplicadaDe(r, mudarQuantidade(r, 'p2', 2))).toBe(false);
});

test('confere nome, celular, rua e número', () => {
  const r = rascunhoPronto();
  expect(validarContato(r.contato, r.endereco)).toEqual({});
  expect(Object.keys(validarContato({ nome: 'A', celular: '849' }, { ...r.endereco, rua: '', numero: '' }))).toEqual([
    'nome', 'celular', 'rua', 'numero',
  ]);
});
