'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { buscarEndereco } from '@/dados/cep';
import { consultarCep, formatarCep, soNumeros, trocarCep } from '@/dominio/area';
import { acharBairro } from '@/parceiros/dominio/regras';
import { escolherPessoa } from '~/estado/pedido';
import { useRascunho } from '~/estado/rascunho';
import { MapaDePerto } from '../Perto';

export function Area() {
  const router = useRouter();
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
  const ponto = (achado && acharBairro(achado.bairro, achado.cidade)) || null;
  const levar = () =>
    useRascunho.getState().alterar((r) => ({ ...r, endereco: { ...trocarCep(r.endereco, cep), ...(achado && { rua: achado.rua, bairro: achado.bairro, cidade: achado.cidade }) } }));
  return (
    <section className="moldura area" aria-labelledby="t-area">
      <MapaDePerto casa={ponto} zoom={ponto ? 1.6 : 1.25} aoEscolher={(p) => { if (achado) levar(); escolherPessoa(p); router.push('/agendar'); }} />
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
