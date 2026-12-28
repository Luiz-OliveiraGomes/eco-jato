'use client';
import { useEffect } from 'react';
import { create } from 'zustand';
import { useRascunho } from './rascunho';
import { useSessao } from './sessao';

const useCarga = create(() => ({ pronto: false }));
/** Verdadeiro depois de ler o que este navegador guarda. Antes disso, a página é igual à que veio pronta. */
export const usePronto = () => useCarga((s) => s.pronto);
export function Ligar() {
  useEffect(() => {
    void Promise.all([useSessao.persist.rehydrate(), useRascunho.persist.rehydrate()]).then(() => {
      const s = useRascunho.getState();
      if (!s.rascunho.chave) s.alterar((r) => ({ ...r, chave: crypto.randomUUID() }));
      useCarga.setState({ pronto: true });
    });
  }, []);
  return null;
}
