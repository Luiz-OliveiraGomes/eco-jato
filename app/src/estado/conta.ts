import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { create } from 'zustand';
import type { ContaConfirmada, PedidoDeCodigo, ProvedorDeEntrada } from '@/dados/entrada';
import { criarEntradaDoServidor } from '@/dados/entrada-servidor';
import { redes, type Rede } from '@/dados/redes';
import { ErroApp } from '@/dominio/erro';
import { useGuardado } from '@/parceiros/estado/guardado';
import { acertarCadastro } from '@/parceiros/estado/candidatura';
import { useVisitas } from '@/parceiros/estado/mundo';
import { esquecerAvisos } from '@/parceiros/estado/vistos';
import { useEquipe } from './equipe';
import { candidatura, servidor } from './servidor';
import { useSessao, type Conta } from './sessao';

/** Quem manda e confere o código. A versão distribuída usa o servidor do site; sem o endereço dele, não há entrada. */
const endereco = process.env.EXPO_PUBLIC_SERVIDOR;
const provedor: ProvedorDeEntrada | null = __DEV__ ? require('@/dev/entrada').entradaLocal : endereco ? criarEntradaDoServidor(endereco) : null;
const exigir = () => {
  if (!provedor) throw new ErroApp('ENTRADA_INDISPONIVEL');
  return provedor;
};

/** Onde a pessoa parou na entrada. Fechar o app recomeça. */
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

/** Distribuído, só aparecem as que a empresa já configurou no servidor. */
export const redesNaTela = async (): Promise<Rede[]> => (__DEV__ ? redes.map((r) => r.rede) : (await provedor?.redes?.ligadas()) ?? []);
const paraEndereco = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/**
 * Abre a página da rede no navegador do aparelho e volta com um bilhete de uso único.
 * O bilhete só vale com o verificador, que não sai daqui: outro aplicativo que o intercepte não entra.
 * Falso quando a pessoa desistiu ou ainda falta o nome.
 */
export async function entrarPelaRede(rede: Rede): Promise<boolean> {
  const r = exigir().redes;
  if (!r || !(await r.ligadas()).includes(rede)) throw new ErroApp('REDE_DESLIGADA');
  const verificador = Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
  const desafio = paraEndereco(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verificador, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const volta = Linking.createURL('entrar');
  const ida = await WebBrowser.openAuthSessionAsync(r.endereco(rede, volta, desafio), volta);
  if (ida.type !== 'success') return false;
  const bilhete = Linking.parse(ida.url).queryParams?.bilhete;
  if (typeof bilhete !== 'string') throw new ErroApp('REDE_RECUSOU');
  const c = await r.trocar(bilhete, verificador);
  if (c.nome) return entrar({ ...c, nome: c.nome });
  useEntrada.setState({ confirmada: c });
  return false;
}

export async function entrar(c: Conta): Promise<true> {
  await servidor.conta.juntarVisitante(c.id, c.celular);
  const parceiroId = c.vinculos.parceiroId ?? (await servidor.parceiro.daConta(c.id))?.id ?? null;
  useSessao.setState({ conta: { ...c, vinculos: { ...c.vinculos, parceiroId } } });
  assumirFilas();
  useGuardado.setState({ dados: null, em: null });
  // Quem se cadastrou por outro aparelho é parceiro neste também. Sem resposta, a entrada segue.
  if (!parceiroId && (await candidatura.minha().catch(() => null))) await abrirCadastro().catch(() => undefined);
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
  await esquecerAvisos();
  useSessao.setState({ conta: null });
  void provedor?.sair?.().catch(() => undefined);
  assumirFilas();
  useGuardado.setState({ dados: null, em: null });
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
  if (conta.vinculos.parceiroId) return (await acertarCadastro(conta.vinculos.parceiroId).catch(() => null)) ?? servidor.parceiro.eu(conta.vinculos.parceiroId);
  const q = await servidor.parceiro.novo(conta.id);
  useSessao.setState({ conta: { ...conta, vinculos: { ...conta.vinculos, parceiroId: q.id } } });
  // Quem já mandou por outro aparelho encontra aqui a resposta.
  return (await acertarCadastro(q.id).catch(() => null)) ?? q;
}
