'use client';
import { useEffect, useState } from 'react';
import { buscarEndereco } from '@/dados/cep';
import { consultarCep, formatarCep, trocarCep } from '@/dominio/area';
import type { Endereco } from '@/dominio/tipos';
import { errosDoEndereco } from '~/estado/pedido';
import { useRascunho } from '~/estado/rascunho';
import { Aviso, Campo, Espera } from '../Campos';

export function Local({ tentou }: { tentou: boolean }) {
  const { rascunho: r, alterar } = useRascunho();
  const { cep, rua, numero, complemento, bairro, cidade } = r.endereco;
  const area = consultarCep(cep).estado;
  const dentro = area === 'atende';
  const [vez, setVez] = useState(0);
  const [resposta, setResposta] = useState<{ de: string; estado: 'achou' | 'nao_existe' | 'falhou' } | null>(null);
  const de = `${cep}${vez}`;
  const atual = resposta?.de === de ? resposta.estado : null;
  const procurar = dentro && !rua && !bairro && !atual;
  useEffect(() => {
    if (!procurar) return;
    let valendo = true;
    buscarEndereco(cep).then((x) => {
      if (!valendo) return;
      if (x.estado === 'achou') alterar((y) => ({ ...y, endereco: { ...y.endereco, rua: x.rua, bairro: x.bairro, cidade: x.cidade } }));
      setResposta({ de, estado: x.estado });
    });
    return () => { valendo = false; };
  }, [procurar, cep, de, alterar]);
  const e = (v: Partial<Endereco>) => alterar((x) => ({ ...x, endereco: { ...x.endereco, ...v } }));
  const erros = tentou ? errosDoEndereco(r.endereco) : {};
  return (
    <div className="local">
      <label className="campo-cep"><span className="so-leitor">CEP</span>
        <input inputMode="numeric" autoComplete="postal-code" placeholder="Seu CEP" value={formatarCep(cep)} onChange={(ev) => alterar((x) => { const endereco = trocarCep(x.endereco, ev.target.value); return endereco === x.endereco ? x : { ...x, endereco, horario: null }; })} />
      </label>
      <div aria-live="polite" className="local-resposta">
        {procurar && <Espera altura={64} />}
        {area === 'fora' && <Aviso tom="atencao">Ainda não chegamos aí. Hoje atendemos Natal, Parnamirim, São Gonçalo do Amarante e Extremoz.</Aviso>}
        {atual === 'nao_existe' && <Aviso tom="atencao">Não achamos esse CEP. Confira o número ou escreva o endereço.</Aviso>}
        {atual === 'falhou' && <Aviso acao={{ titulo: 'Tentar de novo', fazer: () => setVez(vez + 1) }}>Não deu para buscar a rua. Você pode escrever o endereço.</Aviso>}
      </div>
      {dentro && !procurar && (
        <div className="endereco">
          <Campo rotulo="Rua" value={rua} aoMudar={(v) => e({ rua: v })} erro={erros.rua} autoComplete="address-line1" maxLength={120} />
          <Campo rotulo="Número" value={numero} aoMudar={(v) => e({ numero: v })} erro={erros.numero} maxLength={10} />
          <Campo rotulo="Complemento" value={complemento} aoMudar={(v) => e({ complemento: v })} placeholder="Opcional" maxLength={60} />
          <Campo rotulo="Bairro" value={bairro} aoMudar={(v) => e({ bairro: v })} erro={erros.bairro} autoComplete="address-level3" maxLength={60} />
          <p>{cidade}</p>
        </div>
      )}
    </div>
  );
}
