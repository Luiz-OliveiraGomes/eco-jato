import { create } from 'zustand';
import type { ContaConfirmada, PedidoDeCodigo, ProvedorDeEntrada } from '@/dados/entrada';
import { ErroApp } from '@/dominio/erro';
import { rascunhoVazio } from '@/dominio/rascunho';
import { semFiltros } from '@/parceiros/dominio/busca';
import { useGuardado } from '@/parceiros/estado/guardado';
import { useBusca, useParceiros, useVisitas } from '@/parceiros/estado/mundo';
import { useEquipe } from './equipe';
import { useRascunho } from './rascunho';
import { apagarArquivos, novoId, servidor } from './servidor';
import { useSessao, type Conta } from './sessao';

/** Quem manda e confere o código. Enquanto a empresa não contrata um, a versão distribuída não tem entrada. */
const provedor: ProvedorDeEntrada | null = __DEV__ ? require('@/dev/entrada').entradaLocal : null;
const exigir = () => {
  if (!provedor) throw new ErroApp('ENTRADA_INDISPONIVEL');
  return provedor;
};

/** Onde a pessoa parou na entrada. Fechar a folha não perde nada; fechar o app recomeça. */
type Entrada = { celular: string; pedido: PedidoDeCodigo | null; confirmada: ContaConfirmada | null };
const vazia: Entrada = { celular: '', pedido: null, confirmada: null };
export const useEntrada = create<Entrada>(() => vazia);

export async function pedirCodigo() {
  useEntrada.setState({ pedido: await exigir().pedirCodigo(useEntrada.getState().celular) });
}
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

/** O rascunho continua como estava. Entrar nunca envia pedido. */
export async function entrar(c: Conta): Promise<true> {
  await servidor.conta.juntarVisitante(c.id, c.celular);
  const parceiroId = c.vinculos.parceiroId ?? (await servidor.parceiro.daConta(c.id))?.id ?? null;
  useSessao.setState({ conta: { ...c, vinculos: { ...c.vinculos, parceiroId } } });
  assumirFilas();
  useGuardado.setState({ dados: null, em: null });
  useRascunho.getState().alterar((r) => ({ ...r, contato: { nome: r.contato.nome || c.nome, celular: r.contato.celular || c.celular } }));
  useEntrada.setState(vazia);
  return true;
}
const assumirFilas = () => {
  useEquipe.getState().assumir();
  useVisitas.getState().assumir();
};

export const temRegistroPreso = () => useEquipe.getState().fila.length + useVisitas.getState().fila.length > 0;
/** Tira da frente tudo que é desta pessoa. Registro de visita sem envio espera por ela. */
export async function sair() {
  await Promise.all([useEquipe.getState().sincronizar(), useVisitas.getState().sincronizar()].map((p) => p.catch(() => false)));
  useSessao.setState({ conta: null });
  assumirFilas();
  apagarArquivos(useRascunho.getState().rascunho.pecas.flatMap((p) => p.fotos.map((f) => f.uri)));
  useRascunho.setState({ rascunho: rascunhoVazio(novoId()), emEdicao: null });
  useGuardado.setState({ dados: null, em: null });
  useParceiros.setState({ escolha: null });
  useBusca.setState({ filtros: semFiltros, bairro: null });
  useEntrada.setState(vazia);
}
export async function pedirExclusao() {
  const { conta } = useSessao.getState();
  if (!conta) return;
  await exigir().pedirExclusao(conta.id);
  useSessao.setState({ conta: { ...conta, exclusaoPedida: true } });
}
/** Primeira ida ao cadastro de prestador: ele passa a ser desta conta. */
export async function abrirCadastro() {
  const { conta } = useSessao.getState();
  if (!conta) throw new ErroApp('NAO_ENCONTRADO');
  if (conta.vinculos.parceiroId) return servidor.parceiro.eu(conta.vinculos.parceiroId);
  const q = await servidor.parceiro.novo(conta.id);
  useSessao.setState({ conta: { ...conta, vinculos: { ...conta.vinculos, parceiroId: q.id } } });
  return q;
}
