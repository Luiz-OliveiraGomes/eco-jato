import type { AcaoEquipe } from '@/dominio/equipe';
import { ErroApp } from '@/dominio/erro';
import type { Pedido } from '@/dominio/tipos';
import { criarLojaDeVisitas } from '../equipe';

const esperar = () => new Promise((r) => setTimeout(r, 1200));

test('acesso vencido: o registro espera a mesma pessoa entrar de novo, e outra pessoa não o envia', async () => {
  let quem = 'rita', vencido = true;
  const enviados: string[] = [];
  const loja = criarLojaDeVisitas('teste.visitas', () => quem, async (a: AcaoEquipe) => {
    // É o que o app faz quando o servidor diz que o acesso venceu.
    if (vencido) { quem = ''; throw new ErroApp('SEM_SESSAO'); }
    enviados.push(`${quem}:${a.id}`);
    return { id: a.pedidoId } as Pedido;
  });
  loja.getState().registrar({ tipo: 'situacao', pedidoId: 'ped-1', para: 'a_caminho' });
  await esperar();
  const { id } = loja.getState().fila[0] ?? loja.getState().guardadas.rita[0];
  expect(loja.getState().recusadas).toBe(0);
  loja.getState().assumir();

  vencido = false;
  quem = 'caio';
  loja.getState().assumir();
  await loja.getState().sincronizar();
  expect(enviados).toEqual([]);

  quem = 'rita';
  loja.getState().assumir();
  expect(await loja.getState().sincronizar()).toBe(true);
  expect(enviados).toEqual([`rita:${id}`]);
});
