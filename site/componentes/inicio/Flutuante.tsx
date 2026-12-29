'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

/** Acompanha a página e some enquanto outro botão igual (`data-orcar`) está à vista. */
export function Flutuante() {
  const [repetido, setRepetido] = useState(true);
  useEffect(() => {
    const vistos = new Set<Element>();
    const olho = new IntersectionObserver((mudou) => {
      for (const m of mudou) if (m.isIntersecting) vistos.add(m.target); else vistos.delete(m.target);
      setRepetido(vistos.size > 0);
    });
    document.querySelectorAll('[data-orcar]').forEach((e) => olho.observe(e));
    return () => olho.disconnect();
  }, []);
  return <Link href="/agendar" className="botao orcar flutuante" data-some={repetido || undefined} inert={repetido}>Solicitar orçamento</Link>;
}
