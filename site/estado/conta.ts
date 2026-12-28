import { create } from 'zustand';
import type { ContaConfirmada, PedidoDeCodigo, ProvedorDeEntrada } from '@/dados/entrada';
import { ErroApp } from '@/dominio/erro';
import { useRascunho } from './rascunho';
import { servidor } from './servidor';
import { useSessao } from './sessao';

/** Quem manda e confere o código. Enquanto a empresa não contrata um, o site publicado não tem entrada. */
const provedor: ProvedorDeEntrada | null = process.env.NODE_ENV === 'development' ? require('~/dev/entrada').entradaLocal : null;
const exigir = () => {
  if (!provedor) throw new ErroApp('ENTRADA_INDISPONIVEL');
  return provedor;
};

type Entrada = { celular: string; pedido: PedidoDeCodigo | null; confirmada: ContaConfirmada | null };
const vazia: Entrada = { celular: '', pedido: null, confirmada: null };
export const useEntrada = create<Entrada>(() => vazia);

export const pedirCodigo = async () => useEntrada.setState({ pedido: await exigir().pedirCodigo(useEntrada.getState().celular) });
export const corrigirCelular = () => useEntrada.setState({ pedido: null, confirmada: null });

/** Verdadeiro quando já entrou; falso quando ainda falta o nome da conta nova. */
export async function confirmarCodigo(codigo: string): Promise<boolean> {
  const { pedido } = useEntrada.getState();
  if (!pedido) throw new ErroApp('CODIGO_VENCIDO');
  const c = await exigir().confirmar(pedido.id, codigo);
  if (c.nome) return entrar({ ...c, nome: c.nome });
  useEntrada.setState({ confirmada: c });
  return false;
}
export async function criarConta(nome: string) {
  const { confirmada } = useEntrada.getState();
  if (!confirmada) throw new ErroApp('CODIGO_VENCIDO');
  const c = await exigir().criarConta(confirmada.id, nome.trim());
  return entrar({ ...c, nome: c.nome ?? nome.trim() });
}
/** O pedido montado continua como estava. Entrar nunca envia pedido. */
async function entrar(c: ContaConfirmada & { nome: string }): Promise<true> {
  await servidor.conta.juntarVisitante(c.id, c.celular);
  useSessao.setState({ conta: c });
  useRascunho.getState().alterar((r) => ({ ...r, contato: { nome: r.contato.nome || c.nome, celular: r.contato.celular || c.celular } }));
  useEntrada.setState(vazia);
  return true;
}
/** Tira deste navegador o que é da pessoa. */
export function sair() {
  useSessao.setState({ conta: null });
  useRascunho.getState().descartar();
  useRascunho.getState().alterar((r) => ({ ...r, contato: { nome: '', celular: '' }, endereco: { cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '' } }));
  useEntrada.setState(vazia);
}
export async function pedirExclusao() {
  const { conta } = useSessao.getState();
  if (!conta) return;
  await exigir().pedirExclusao(conta.id);
}
