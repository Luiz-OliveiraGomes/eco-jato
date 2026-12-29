import type { Pedido } from '@/dominio/tipos';
import { criarLojaDeVisitas } from '@/estado/equipe';
import { aoAtualizar, doAparelho } from '@/estado/servidor';
import { aoLer, parceiroAtual } from '@/estado/sessao';
import { trabalho } from './trabalho';

export const parceiros = doAparelho;
export const useVisitas = criarLojaDeVisitas('ecojato.parceiros.visitas.v1', parceiroAtual, (a) => trabalho.registrar(parceiroAtual(), a));
export const visitasConfirmadas = async (): Promise<Pedido[]> =>
  (await trabalho.servicos(parceiroAtual())).filter((s) => s.atribuicao.vez !== 'gestao_confirmar' && s.atribuicao.vez !== 'cliente_aprovar').map((s) => s.pedido);

aoAtualizar.add(async ({ eraParceiro }) => {
  await aoLer(useVisitas);
  // A fila continua de quem a escreveu; só essa pessoa, ao entrar, volta a enviá-la.
  const v = useVisitas.getState();
  if (v.autor === undefined && v.fila.length && eraParceiro) useVisitas.setState({ autor: eraParceiro });
});
