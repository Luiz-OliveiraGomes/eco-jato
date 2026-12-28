'use client';
import { useEffect, useState } from 'react';

export function Codigo() {
  const [v, setV] = useState<{ final: string; codigo: string } | null>(null);
  useEffect(() => {
    const ler = () => setV(JSON.parse(localStorage.getItem('ecojato.dev.codigo') ?? 'null'));
    ler();
    addEventListener('storage', ler);
    return () => removeEventListener('storage', ler);
  }, []);
  return <main style={{ padding: 40 }}><p>{v ? `Código para o final ${v.final}` : 'Nenhum código pedido ainda.'}</p><h1>{v?.codigo}</h1></main>;
}
