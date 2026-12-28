'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buscarEndereco } from '@/dados/cep';
import { consultarCep, formatarCep, soNumeros, trocarCep } from '@/dominio/area';
import { acharBairro } from '@/parceiros/dominio/regras';
import { useRascunho } from '~/estado/rascunho';
import { Mapa } from '../Mapa';

export function Area() {
  const [cep, setCep] = useState('');
  const [lugar, setLugar] = useState<{ cep: string; rua: string; bairro: string; cidade: string } | null>(null);
  const area = consultarCep(cep).estado;
  const dentro = area === 'atende' || area === 'confirmar';
  useEffect(() => {
    if (!dentro) return;
    let valendo = true;
    buscarEndereco(cep).then((r) => valendo && setLugar(r.estado === 'achou' ? { cep, ...r } : null));
    return () => { valendo = false; };
  }, [cep, dentro]);
  const achado = dentro && lugar?.cep === cep ? lugar : null;
  const ponto = achado && acharBairro(achado.bairro, achado.cidade);
  const levar = () =>
    useRascunho.getState().alterar((r) => ({ ...r, endereco: { ...trocarCep(r.endereco, cep), ...(achado && { rua: achado.rua, bairro: achado.bairro, cidade: achado.cidade }) } }));
  return (
    <section className="moldura area" aria-labelledby="t-area">
      <Mapa foco={ponto} zoom={ponto ? 2.5 : 1.25} rotulo="Mapa de Natal">
        {ponto && <g transform={`translate(${ponto.x} ${ponto.y})`} className="alfinete"><circle r={34} /><circle r={11} /></g>}
      </Mapa>
      <div className="area-texto">
        <h2 id="t-area">Sua casa está na área?</h2>
        <label className="campo-cep">
          <span className="so-leitor">CEP</span>
          <input inputMode="numeric" autoComplete="postal-code" placeholder="Seu CEP" value={formatarCep(cep)} onChange={(e) => setCep(soNumeros(e.target.value, 8))} />
        </label>
        <div aria-live="polite" className="area-resposta">
          {area === 'atende' && <p>{achado?.bairro ? `${achado.bairro}, ${achado.cidade}. ` : ''}Pode pedir.</p>}
          {area === 'confirmar' && <p>{achado?.cidade ? `${achado.cidade}. ` : ''}Pode pedir, e a gente confirma se chega aí.</p>}
          {area === 'fora' && <p>Ainda não chegamos aí. Hoje atendemos só o Rio Grande do Norte.</p>}
          {dentro && <Link href="/agendar" className="botao" onClick={levar}>Agendar neste endereço</Link>}
        </div>
      </div>
    </section>
  );
}
