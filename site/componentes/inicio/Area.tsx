'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buscarEndereco } from '@/dados/cep';
import { consultarCep, formatarCep, soNumeros, trocarCep } from '@/dominio/area';
import { useRascunho } from '~/estado/rascunho';

export function Area() {
  const [cep, setCep] = useState('');
  const [lugar, setLugar] = useState<{ cep: string; rua: string; bairro: string; cidade: string } | null>(null);
  const area = consultarCep(cep).estado;
  const dentro = area === 'atende';
  useEffect(() => {
    if (!dentro) return;
    let valendo = true;
    buscarEndereco(cep).then((r) => valendo && setLugar(r.estado === 'achou' ? { cep, ...r } : null));
    return () => { valendo = false; };
  }, [cep, dentro]);
  const achado = dentro && lugar?.cep === cep ? lugar : null;
  const levar = () =>
    useRascunho.getState().alterar((r) => ({ ...r, endereco: { ...trocarCep(r.endereco, cep), ...(achado && { rua: achado.rua, bairro: achado.bairro, cidade: achado.cidade }) } }));
  return (
    <section className="moldura area" aria-labelledby="t-area">
      <div>
        <h2 id="t-area">Sua casa está na área?</h2>
        <p className="area-onde">Natal, Parnamirim, São Gonçalo do Amarante e Extremoz.</p>
      </div>
      <div>
        <label className="campo-cep">
          <span className="so-leitor">CEP</span>
          <input inputMode="numeric" autoComplete="postal-code" placeholder="Seu CEP" value={formatarCep(cep)} onChange={(e) => setCep(soNumeros(e.target.value, 8))} />
        </label>
        <div aria-live="polite" className="area-resposta">
          {dentro && <p>Atendemos aí{achado ? `: ${[achado.bairro, achado.cidade].filter(Boolean).join(', ')}` : ''}.</p>}
          {area === 'fora' && <p>Ainda não chegamos aí.</p>}
          {dentro && <Link href="/agendar" className="botao orcar" onClick={levar}>Solicitar orçamento</Link>}
        </div>
      </div>
    </section>
  );
}
