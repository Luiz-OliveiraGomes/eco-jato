'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePronto } from './pronto';
import { useSessao } from './sessao';

export type Consulta<T> = { dados: T | null; erro: unknown; carregando: boolean; recarregar: () => void };
type Estado<T> = { de: string; dados: T | null; erro: unknown; carregando: boolean };

/** Busca ao abrir e quando a pessoa volta para a aba. O que é de uma conta nunca aparece em outra. */
export function useConsulta<T>(buscar: () => Promise<T>, chave = ''): Consulta<T> {
  const pronto = usePronto();
  const dono = useSessao((s) => s.conta?.id ?? '');
  const de = `${dono}|${chave}`;
  const [e, setE] = useState<Estado<T>>({ de: '', dados: null, erro: null, carregando: true });
  const f = useRef(buscar);
  useEffect(() => { f.current = buscar; });
  const recarregar = useCallback(() => {
    setE((s) => (s.de === de ? { ...s, carregando: true } : { de, dados: null, erro: null, carregando: true }));
    f.current().then(
      (dados) => setE((s) => (s.de === de ? { de, dados, erro: null, carregando: false } : s)),
      (erro) => setE((s) => (s.de === de ? { ...s, erro, carregando: false } : s)),
    );
  }, [de]);
  useEffect(() => {
    if (!pronto) return;
    recarregar();
    const voltou = () => document.visibilityState === 'visible' && recarregar();
    document.addEventListener('visibilitychange', voltou);
    return () => document.removeEventListener('visibilitychange', voltou);
  }, [pronto, recarregar]);
  return e.de === de ? { dados: e.dados, erro: e.erro, carregando: e.carregando, recarregar } : { dados: null, erro: null, carregando: true, recarregar };
}
