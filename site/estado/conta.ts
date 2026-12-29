import { create } from 'zustand';
import { lerCelular, type ContaConfirmada, type PedidoDeCodigo, type ProvedorDeEntrada } from '@/dados/entrada';
import { criarEntradaDoServidor } from '@/dados/entrada-servidor';
import { redes, type Rede } from '@/dados/redes';
import { ErroApp } from '@/dominio/erro';
import { useRascunho } from './rascunho';
import { enderecoDoServidor } from './remoto';
import { useSessao } from './sessao';

/** Quem manda e confere o código é o servidor, em `functions/api/entrada`. */
const provedor: ProvedorDeEntrada = criarEntradaDoServidor(enderecoDoServidor);

type Entrada = { celular: string; pedido: PedidoDeCodigo | null; confirmada: ContaConfirmada | null };
const vazia: Entrada = { celular: '', pedido: null, confirmada: null };
export const useEntrada = create<Entrada>(() => vazia);

export const pedirCodigo = async () => useEntrada.setState({ pedido: await provedor.pedirCodigo(useEntrada.getState().celular) });
export const corrigirCelular = () => useEntrada.setState({ pedido: null, confirmada: null });

/** Verdadeiro quando já entrou; falso quando ainda falta o nome da conta nova. */
export async function confirmarCodigo(codigo: string): Promise<boolean> {
  const { pedido } = useEntrada.getState();
  if (!pedido) throw new ErroApp('CODIGO_VENCIDO');
  const c = await provedor.confirmar(pedido.id, codigo);
  if (c.nome) return entrar({ ...c, nome: c.nome });
  useEntrada.setState({ confirmada: c });
  return false;
}
export async function criarConta(nome: string) {
  const { confirmada } = useEntrada.getState();
  if (!confirmada) throw new ErroApp('CODIGO_VENCIDO');
  const c = await provedor.criarConta(confirmada.id, nome.trim());
  return entrar({ ...c, nome: c.nome ?? nome.trim() });
}
/** Publicado, só aparecem as que a empresa já configurou no servidor. */
export const redesNaTela = async (): Promise<Rede[]> => process.env.NODE_ENV === 'development' ? redes.map((r) => r.rede) : (await provedor.redes?.ligadas()) ?? [];
export async function irPelaRede(rede: Rede, volta: string) {
  if (!(await provedor.redes?.ligadas())?.includes(rede)) throw new ErroApp('REDE_DESLIGADA');
  location.assign(provedor.redes!.endereco(rede, `${location.origin}/entrar?volta=${encodeURIComponent(volta)}`));
}
/** A pessoa voltou da rede com a entrada feita. Conta nova ainda pode precisar do nome. */
export async function voltarDaRede() {
  const c = await provedor.redes!.eu();
  if (c.nome) await entrar({ ...c, nome: c.nome });
  else useEntrada.setState({ confirmada: c });
}
/** O pedido montado continua como estava. Entrar nunca envia pedido. */
async function entrar(c: ContaConfirmada & { nome: string }): Promise<true> {
  useSessao.setState({ conta: c });
  useRascunho.getState().alterar((r) => ({ ...r, contato: { nome: r.contato.nome || c.nome, celular: r.contato.celular || c.celular } }));
  // Veio por uma rede, sem celular: a tela já traz o número que a pessoa escreveu no pedido.
  useEntrada.setState({ ...vazia, celular: c.celular ? '' : lerCelular(useRascunho.getState().rascunho.contato.celular) });
  return true;
}
/** Tira deste navegador o que é da pessoa. */
export function sair() {
  void provedor.sair?.().catch(() => undefined);
  useSessao.setState({ conta: null });
  useRascunho.getState().descartar();
  useRascunho.getState().alterar((r) => ({ ...r, contato: { nome: '', celular: '' }, endereco: { cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '' } }));
  useEntrada.setState(vazia);
}
export async function pedirExclusao() {
  const { conta } = useSessao.getState();
  if (!conta) return;
  await provedor.pedirExclusao(conta.id);
}
