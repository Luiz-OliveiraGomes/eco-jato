import { bancoVazio } from '@/dados/servidor-demo';
import { financeiroVazio } from '@/financeiro/tipos';
import type * as Semente from '@/parceiros/dados/semente';
import { criarMundoParceiros } from '@/parceiros/dados/servidor-parceiros';
import { clienteAtual } from './sessao';

export const novoId = () => crypto.randomUUID();

/** Pessoas e preços de exemplo existem só em desenvolvimento: o site publicado não os leva. */
const semente: typeof Semente | null = process.env.NODE_ENV === 'development' ? require('@/parceiros/dados/semente') : null;
/** Sem servidor, o site publicado não pode dizer que o pedido chegou à empresa. */
export const enviaPedido = process.env.NODE_ENV === 'development';

const CHAVE = 'ecojato.site.v1';
/** Único ponto de troca: o servidor real entra aqui, com o mesmo contrato que o app usa. */
export const servidor = criarMundoParceiros({
  ler: async () => localStorage.getItem(CHAVE),
  guardar: async (v) => localStorage.setItem(CHAVE, v),
  agora: () => new Date(),
  novoId,
  rede: () => (navigator.onLine ? 'normal' : 'sem_rede'),
  espera: 260,
  cliente: clienteAtual,
  inicial: () => {
    // Os pedidos de exemplo só ocupam a agenda. Quem abre o site começa sem nenhum.
    const m = semente?.sementeParceiros(new Date());
    return m ? { ...m, moveis: [], pedidos: m.pedidos.map((p) => ({ ...p, clienteId: 'exemplo' })) } : { ...bancoVazio(), financeiro: financeiroVazio(), rede: { parceiros: [], atribuicoes: {}, ocorrencias: [], ajustes: [], comissaoPct: 0 } };
  },
  financeiro: () => semente?.financeiroDeExemplo() ?? financeiroVazio(),
});
