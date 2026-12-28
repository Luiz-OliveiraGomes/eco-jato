import { soNumeros } from '@/dominio/area';

export type Vinculos = { gestao: boolean; equipe: boolean; parceiroId: string | null };
export type PedidoDeCodigo = { id: string; celular: string; reenviarEm: string; venceEm: string };
/** `nome` nulo: o celular foi confirmado, mas a conta ainda não existe. */
export type ContaConfirmada = { id: string; celular: string; nome: string | null; vinculos: Vinculos };

/** Contrato com quem envia e confere o código. O app nunca sabe o código certo. */
export type ProvedorDeEntrada = {
  pedirCodigo(celular: string): Promise<PedidoDeCodigo>;
  confirmar(pedidoId: string, codigo: string): Promise<ContaConfirmada>;
  criarConta(contaId: string, nome: string): Promise<ContaConfirmada>;
  pedirExclusao(contaId: string): Promise<void>;
  sair?(): Promise<void>;
};

/** Aceita colar com +55, espaços e traços. */
export const lerCelular = (t: string) => {
  const n = soNumeros(t);
  return (n.length > 11 && n.startsWith('55') ? n.slice(2) : n).slice(0, 11);
};
export const celularValido = (n: string) => /^[1-9]{2}9\d{8}$/.test(n);
export const celularEscondido = (n: string) => `•••• ${n.slice(-4)}`;
