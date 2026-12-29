import { soNumeros } from '@/dominio/area';
import type { Rede } from './redes';

export type Vinculos = { gestao: boolean; equipe: boolean; parceiroId: string | null };
/** `canal`: por onde o código foi. */
export type PedidoDeCodigo = { id: string; celular: string; reenviarEm: string; venceEm: string; canal?: 'whatsapp' | 'sms' };
/** `nome` nulo: o celular foi confirmado, mas a conta ainda não existe. */
export type ContaConfirmada = { id: string; celular: string; nome: string | null; vinculos: Vinculos };

/** Google, Apple e Facebook. A senha é digitada na página deles, nunca aqui. */
export type EntradaPorRede = {
  /** As que a empresa já configurou. */
  ligadas(): Promise<Rede[]>;
  /** Para onde levar a pessoa. O app manda o `desafio` e recebe um bilhete na volta. */
  endereco(rede: Rede, para: string, desafio?: string): string;
  /** Quem acabou de entrar neste navegador. */
  eu(): Promise<ContaConfirmada>;
  trocar(bilhete: string, verificador: string): Promise<ContaConfirmada>;
};
/** Contrato com quem envia e confere o código. O app nunca sabe o código certo. */
export type ProvedorDeEntrada = {
  pedirCodigo(celular: string): Promise<PedidoDeCodigo>;
  confirmar(pedidoId: string, codigo: string): Promise<ContaConfirmada>;
  criarConta(contaId: string, nome: string): Promise<ContaConfirmada>;
  pedirExclusao(contaId: string): Promise<void>;
  sair?(): Promise<void>;
  redes?: EntradaPorRede;
};

/** Aceita colar com +55, espaços e traços. */
export const lerCelular = (t: string) => {
  const n = soNumeros(t);
  return (n.length > 11 && n.startsWith('55') ? n.slice(2) : n).slice(0, 11);
};
export const celularValido = (n: string) => /^[1-9]{2}9\d{8}$/.test(n);
export const celularEscondido = (n: string) => `•••• ${n.slice(-4)}`;
