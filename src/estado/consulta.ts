import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

export type Consulta<T> = { dados: T | null; erro: unknown; carregando: boolean; recarregar: () => void };

/** Busca ao abrir e ao voltar para a tela. Mantém o que já estava visível enquanto atualiza. */
export function useConsulta<T>(buscar: () => Promise<T>, chave = ''): Consulta<T> {
  const [estado, setEstado] = useState<{ dados: T | null; erro: unknown; carregando: boolean }>({ dados: null, erro: null, carregando: true });
  const vez = useRef(0);
  const recarregar = useCallback(() => {
    const minha = ++vez.current;
    setEstado((s) => ({ ...s, carregando: true }));
    buscar().then(
      (dados) => minha === vez.current && setEstado({ dados, erro: null, carregando: false }),
      (erro: unknown) => minha === vez.current && setEstado((s) => ({ ...s, erro, carregando: false })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  useFocusEffect(
    useCallback(() => {
      recarregar();
      return () => void vez.current++;
    }, [recarregar]),
  );
  return { ...estado, recarregar };
}
