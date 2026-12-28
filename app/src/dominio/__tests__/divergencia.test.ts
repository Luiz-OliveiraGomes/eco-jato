import { decidirDivergencia, relatarDivergencia, responderDivergencia } from '@/dominio/divergencia';
import { mudarSituacao } from '@/dominio/situacao';
import { pedido, sofa } from './exemplos';

const em = '2026-12-28T12:00:00.000Z';
const fixo = { lugares: '3', modelo: 'fixo', tecido: 'tecido' };
const retratil = { lugares: '3', modelo: 'retratil', tecido: 'tecido' };
const valor = { tipo: 'definido', centavos: 15000, origem: 'gestao' } as const;
const noLocal = () => pedido({ situacao: 'no_local', pecas: [sofa({ opcoes: fixo })], valor });
const relatado = () => relatarDivergencia(noLocal(), { id: 'd1', pecaId: 'p1', opcoes: retratil, em });

test('sofá fixo que era retrátil vai para a gestão sem mudar o valor', () => {
  const p = relatado();
  expect(p.divergencia).toMatchObject({ estado: 'aguardando_gestao', pecaId: 'p1' });
  expect(p.valor).toEqual(valor);
  expect(p.pecas[0].opcoes).toEqual(fixo);
});

test('o serviço não começa com revisão aberta', () => {
  expect(() => mudarSituacao(relatado(), 'em_andamento', 'equipe', em)).toThrow(
    expect.objectContaining({ codigo: 'REVISAO_PENDENTE' }),
  );
});

test('gestão mantém o combinado e libera o serviço', () => {
  const p = decidirDivergencia(relatado(), { decisao: 'manter' });
  expect(p.valor).toEqual(valor);
  expect(mudarSituacao(p, 'em_andamento', 'equipe', em).situacao).toBe('em_andamento');
});

test('valor novo só vale depois do sim do cliente', () => {
  const p = decidirDivergencia(relatado(), { decisao: 'alterar', centavos: 18000 });
  expect(p.divergencia?.estado).toBe('aguardando_cliente');
  expect(p.valor).toEqual(valor);
  expect(() => mudarSituacao(p, 'em_andamento', 'equipe', em)).toThrow();
  const aceito = responderDivergencia(p, true);
  expect(aceito.valor).toEqual({ tipo: 'definido', centavos: 18000, origem: 'gestao' });
  expect(aceito.pecas[0].opcoes).toEqual(retratil);
  const recusado = responderDivergencia(p, false);
  expect(recusado.valor).toEqual(valor);
  expect(recusado.pecas[0].opcoes).toEqual(fixo);
  expect(recusado.divergencia).toMatchObject({ estado: 'resolvida', resultado: 'recusada' });
});

test('só se relata diferença com a equipe no local', () => {
  expect(() => relatarDivergencia(pedido(), { id: 'd', pecaId: 'p1', opcoes: fixo, em })).toThrow();
});
