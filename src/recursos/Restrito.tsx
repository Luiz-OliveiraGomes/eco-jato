import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { useSessao } from '@/estado/sessao';

/** Nada da área aparece antes de saber quem está usando. No servidor, a mesma regra vale de novo. */
export function Restrito({ pode, children }: { pode: boolean; children: ReactNode }) {
  const lida = useSessao((s) => s.lida);
  if (!lida) return null;
  return pode ? children : <Redirect href="/conta" />;
}
