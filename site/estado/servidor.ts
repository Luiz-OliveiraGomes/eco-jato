import type { Horario, Movel, Peca, Pedido, Rascunho } from '@/dominio/tipos';
import type { Dia } from '@/dominio/agenda';
import { configurarEmpresa, empresaDoSite } from '@/dominio/empresa';
import { ErroApp } from '@/dominio/erro';
import type { PagamentoDoCliente } from '@/financeiro/cobranca';
import type { Acompanhamento, Onde } from '@/parceiros/dados/servidor-parceiros';
import type { Profissional } from '@/parceiros/dominio/busca';
import type { Escolha } from '@/parceiros/dominio/tipos';
import { subirFotos } from './fotos';
import { chamar } from './remoto';
import { useSessao } from './sessao';

// Expediente e cidades do site. O aplicativo segue com os dele.
configurarEmpresa(empresaDoSite);

export const novoId = () => crypto.randomUUID();

/** Sem conta não há o que perguntar ao servidor. */
const temConta = () => !!useSessao.getState().conta;
const pedir = <T,>(acao: string, corpo?: object) => chamar<T>('pedidos', acao, corpo);

/** Os pedidos de verdade, guardados no servidor em `functions/api/pedidos`. */
export const servidor = {
  cliente: {
    dias: (id: string) => pedir<Dia[]>('dias-remarcar', { id }),
    pedidos: async () => (temConta() ? pedir<Pedido[]>('lista') : []),
    pedido: async (id: string) => { if (!temConta()) throw new ErroApp('NAO_ENCONTRADO'); return pedir<{ pedido: Pedido; pagamento: PagamentoDoCliente }>('um', { id }); },
    cancelar: (id: string) => pedir<Pedido>('cancelar', { id }),
    remarcar: (id: string, horario: Horario) => pedir<Pedido>('remarcar', { id, horario }),
    aceitarOrcamento: (id: string) => pedir<Pedido>('aceitar', { id }),
    responderDivergencia: (id: string, aceita: boolean) => pedir<Pedido>('divergencia', { id, aceita }),
    pedirAjuda: (a: { id: string; assunto: string; texto: string }) => pedir<Pedido>('ajuda', a),
    moveis: async () => (temConta() ? pedir<Movel[]>('moveis') : []),
    renomearMovel: (id: string, apelido: string) => pedir<object>('apelido', { id, apelido }),
  },
  procura: {
    diasDaEco: (o: Onde) => pedir<Dia[]>('dias', o),
    async enviar(rascunho: Rascunho, escolha: Escolha) {
      await subirFotos(rascunho.pecas.flatMap((p) => p.fotos));
      return pedir<Pedido>('enviar', { rascunho, escolha });
    },
    /** Falso quando ninguém da rede atende: a etapa de escolher nem aparece. */
    temQuemAtenda: async (o: Onde) => (await pedir<{ tem: boolean }>('tem-parceiro', o)).tem,
    profissionais: (o: Onde) => pedir<Profissional[]>('parceiros', o),
    dias: (parceiro: string, pecas: Peca[]) => pedir<Dia[]>('dias-do-parceiro', { parceiro, pecas }),
    acompanhar: async (id: string) => (temConta() ? (await pedir<{ rede: Acompanhamento | null }>('acompanhar', { id })).rede : null),
    diasParaTrocar: (id: string, parceiro: string) => pedir<Dia[]>('dias-trocar', { id, parceiro }),
    trocar: (id: string, escolha: Escolha, horario?: Horario) => pedir<Pedido>('trocar', { id, escolha, horario }),
    aprovar: (id: string, sim: boolean) => pedir<Pedido>('aprovar', { id, sim }),
    avaliar: (id: string, v: { nota: number; marcas: string[]; texto: string }) => pedir<object>('avaliar', { id, ...v }),
  },
};
