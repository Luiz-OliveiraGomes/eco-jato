import { ErroApp } from '@/dominio/erro';
import type { AcaoEquipe } from '@/dominio/equipe';
import { doAparelho, redeDaEmpresa } from '@/estado/servidor';
import type { DadosDoPix } from '@/financeiro/pix';
import { doServidor } from '../dominio/regras';
import type { MeuTrabalho } from './guardado';

const local = doAparelho.parceiro;
/** Aprovado pelos donos: convites e agenda vêm do servidor. Os de exemplo e quem ainda preenche o cadastro ficam no aparelho. */
const naRede = async (id: string) => doServidor({ id }) && (await local.eu(id)).situacao === 'aprovado';

async function inicio(id: string): Promise<MeuTrabalho> {
  if (!(await naRede(id))) return local.inicio(id);
  try {
    const d = await redeDaEmpresa.inicio();
    // Neste aparelho a pessoa tem outro número. O resto do cadastro que vale é o do servidor.
    return { ...d, eu: { ...d.eu, id } };
  } catch (e) {
    // A empresa tirou a pessoa da rede depois de aprovar.
    if (!(e instanceof ErroApp) || e.codigo !== 'NAO_ENCONTRADO') throw e;
    const d = await local.inicio(id);
    return { ...d, eu: { ...d.eu, situacao: 'suspenso', motivo: 'Fale com a Eco Jato' } };
  }
}
const servicos = async (id: string) => (await inicio(id)).servicos;

/** O dia a dia do parceiro, venha do servidor ou deste aparelho. As telas não precisam saber de onde. */
export const trabalho = {
  inicio,
  servicos,
  async servico(id: string, pedidoId: string) {
    const s = (await servicos(id)).find((x) => x.pedido.id === pedidoId);
    if (!s) throw new ErroApp('NAO_ENCONTRADO');
    return s;
  },
  aceitar: async (id: string, pedidoId: string, convite: string): Promise<unknown> => ((await naRede(id)) ? redeDaEmpresa.aceitar(pedidoId, convite) : local.aceitar(id, pedidoId, convite)),
  recusar: async (id: string, pedidoId: string, convite: string, motivo: string): Promise<unknown> => ((await naRede(id)) ? redeDaEmpresa.recusar(pedidoId, convite, motivo) : local.recusar(id, pedidoId, convite, motivo)),
  desistir: async (id: string, pedidoId: string, motivo: string): Promise<unknown> => ((await naRede(id)) ? redeDaEmpresa.desistir(pedidoId, motivo) : local.desistir(id, pedidoId, motivo)),
  pausar: async (id: string, pausado: boolean): Promise<unknown> => ((await naRede(id)) ? redeDaEmpresa.pausar(pausado) : local.pausar(id, pausado)),
  async fecharDia(id: string, data: string, fechado: boolean): Promise<unknown> {
    if (await naRede(id)) return redeDaEmpresa.fecharDia(data, fechado);
    const { disponibilidade: d } = await local.eu(id), outros = d.bloqueios.filter((b) => b.data !== data);
    return local.salvar(id, { disponibilidade: { ...d, bloqueios: fechado ? [...outros, { data, inicio: 0, fim: 1440 }] : outros } });
  },
  registrar: async (id: string, a: AcaoEquipe) => ((await naRede(id)) ? redeDaEmpresa.registrar(a) : local.registrar(id, a)),
  /** Só existe para quem está no servidor: os de exemplo já vêm com uma conta. */
  guardarPix: (d: DadosDoPix): Promise<unknown> => redeDaEmpresa.guardarPix(d),
  resgatar: async (id: string, chave: string, centavos: number) => ((await naRede(id)) ? redeDaEmpresa.resgatar(chave, centavos) : local.resgatar(id, chave, centavos)),
  resgate: async (id: string, resgateId: string) => ((await naRede(id)) ? redeDaEmpresa.resgate(resgateId) : local.resgate(id, resgateId)),
  /** O que aparece logo depois de encerrar a visita. */
  async conclusao(id: string, pedidoId: string) {
    if (!(await naRede(id))) return local.conclusao(id, pedidoId);
    const d = await inicio(id), s = d.servicos.find((x) => x.pedido.id === pedidoId);
    if (!s) throw new ErroApp('NAO_ENCONTRADO');
    return { pedido: { numero: s.pedido.numero, pecas: s.pedido.pecas, situacao: s.pedido.situacao }, ganho: d.ganhos.find((g) => g.id === pedidoId) ?? null, disponivel: d.carteira.saldos.disponivel };
  },
};
