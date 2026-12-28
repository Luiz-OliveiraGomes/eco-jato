import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ContaConfirmada } from '@/dados/entrada';
import { VISITANTE } from '@/dados/servidor-demo';

export type Conta = ContaConfirmada & { nome: string };
type Sessao = { conta: Conta | null };
export const useSessao = create<Sessao>()(persist(() => ({ conta: null }) as Sessao, { name: 'ecojato.site.sessao.v1', skipHydration: true }));
export const clienteAtual = () => useSessao.getState().conta?.id ?? VISITANTE;
