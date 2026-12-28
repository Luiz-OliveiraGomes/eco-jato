import type { ContaConfirmada, PedidoDeCodigo, ProvedorDeEntrada, Vinculos } from '@/dados/entrada';
import { ErroApp } from '@/dominio/erro';

type Fixa = { nome: string; vinculos: Vinculos };
type Dep = {
  ler(): Promise<string | null>; guardar(v: string): Promise<void>; agora(): Date; novoId(): string;
  sortear(): string;
  /** Mostra o código a quem está desenvolvendo, fora do app. */
  mostrar(celular: string, codigo: string): void;
  fixas: Record<string, Fixa>;
};
const regras = { validade: 10, reenvio: 0.5, tentativas: 5 };
const semVinculo: Vinculos = { gestao: false, equipe: false, parceiroId: null };

/**
 * SÓ EM DESENVOLVIMENTO: faz o papel do serviço que manda o código por mensagem.
 * O código é sorteado a cada pedido e não aparece em nenhuma tela. Não é segurança.
 */
export function criarEntradaLocal(dep: Dep): ProvedorDeEntrada {
  type Pedido = PedidoDeCodigo & { codigo: string; erros: number; usado: boolean };
  let atual: Pedido | null = null;
  const contas = async (): Promise<Record<string, { id: string; nome: string }>> => JSON.parse((await dep.ler()) ?? '{}');
  const mais = (min: number) => new Date(dep.agora().getTime() + min * 60_000).toISOString();
  const publico = ({ id, celular, reenviarEm, venceEm }: Pedido): PedidoDeCodigo => ({ id, celular, reenviarEm, venceEm });
  const montar = async (celular: string): Promise<ContaConfirmada> => {
    const fixa = dep.fixas[celular];
    const conta = (await contas())[celular];
    return { id: conta?.id ?? `conta-${celular}`, celular, nome: fixa?.nome ?? conta?.nome ?? null, vinculos: fixa?.vinculos ?? semVinculo };
  };
  return {
    pedirCodigo: async (celular) => {
      if (atual?.celular === celular && !atual.usado && dep.agora().toISOString() < atual.reenviarEm) return publico(atual);
      atual = { id: dep.novoId(), celular, codigo: dep.sortear(), erros: 0, usado: false, reenviarEm: mais(regras.reenvio), venceEm: mais(regras.validade) };
      dep.mostrar(celular, atual.codigo);
      return publico(atual);
    },
    confirmar: async (pedidoId, codigo) => {
      if (!atual || atual.id !== pedidoId || dep.agora().toISOString() >= atual.venceEm) throw new ErroApp('CODIGO_VENCIDO');
      if (atual.erros >= regras.tentativas) throw new ErroApp('MUITAS_TENTATIVAS');
      if (codigo !== atual.codigo) {
        atual.erros++;
        throw new ErroApp('CODIGO_ERRADO');
      }
      atual.usado = true;
      return montar(atual.celular);
    },
    criarConta: async (contaId, nome) => {
      if (!atual?.usado || (await montar(atual.celular)).id !== contaId) throw new ErroApp('CODIGO_VENCIDO');
      const { celular } = atual;
      const todas = await contas();
      await dep.guardar(JSON.stringify({ ...todas, [celular]: { id: contaId, nome: todas[celular]?.nome ?? nome } }));
      return montar(celular);
    },
    pedirExclusao: async () => undefined,
  };
}
