import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useSessao } from './sessao';

export type Consulta<T> = { dados: T | null; erro: unknown; carregando: boolean; recarregar: () => void };
type Estado<T> = { de: string; dados: T | null; erro: unknown; carregando: boolean };

/** Busca ao abrir e ao voltar para a tela. Mantém o que já estava visível, menos quando muda a conta ou o assunto. */
export function useConsulta<T>(buscar: () => Promise<T>, chave = ''): Consulta<T> {
  const de = `${useSessao((s) => s.conta?.id) ?? ''}/${chave}`;
  const [estado, setEstado] = useState<Estado<T>>({ de, dados: null, erro: null, carregando: true });
  const vez = useRef(0);
  const recarregar = useCallback(() => {
    const minha = ++vez.current;
    const antes = (s: Estado<T>) => (s.de === de ? s : { de, dados: null, erro: null, carregando: true });
    setEstado((s) => ({ ...antes(s), carregando: true }));
    buscar().then(
      (dados) => minha === vez.current && setEstado({ de, dados, erro: null, carregando: false }),
      (erro: unknown) => minha === vez.current && setEstado((s) => ({ ...antes(s), erro, carregando: false })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [de]);
  useFocusEffect(
    useCallback(() => {
      recarregar();
      return () => void vez.current++;
    }, [recarregar]),
  );
  const meu = estado.de === de;
  return { dados: meu ? estado.dados : null, erro: meu ? estado.erro : null, carregando: meu ? estado.carregando : true, recarregar };
}
