'use client';
import { useEffect, useState } from 'react';
import { buscarEndereco } from '@/dados/cep';
import { consultarCep, formatarCep, trocarCep } from '@/dominio/area';
import { acharBairro } from '@/parceiros/dominio/regras';
import { escolherPessoa } from '~/estado/pedido';
import { useRascunho } from '~/estado/rascunho';
import { Aviso, Espera } from '../Campos';
import { MapaDePerto } from '../Perto';

export function Local() {
  const { rascunho: r, escolha, alterar } = useRascunho();
  const { cep, rua, bairro, cidade } = r.endereco;
  const area = consultarCep(cep).estado;
  const dentro = area === 'atende' || area === 'confirmar';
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
  const ponto = (bairro && acharBairro(bairro, cidade)) || null;
  return (
    <div className="local">
      <label className="campo-cep"><span className="so-leitor">CEP</span>
        <input inputMode="numeric" autoComplete="postal-code" placeholder="Seu CEP" value={formatarCep(cep)} onChange={(e) => alterar((x) => { const endereco = trocarCep(x.endereco, e.target.value); return endereco === x.endereco ? x : { ...x, endereco, horario: null }; })} />
      </label>
      <div aria-live="polite" className="local-resposta">
        {procurar && <Espera altura={64} />}
        {area === 'fora' && <Aviso tom="atencao">Ainda não chegamos aí. Hoje atendemos só o Rio Grande do Norte.</Aviso>}
        {atual === 'nao_existe' && <Aviso tom="atencao">Não achamos esse CEP. Confira o número ou siga e escreva a rua depois.</Aviso>}
        {atual === 'falhou' && <Aviso acao={{ titulo: 'Tentar de novo', fazer: () => setVez(vez + 1) }}>Não deu para buscar a rua. Pode seguir e escrever depois.</Aviso>}
        {dentro && (rua || bairro) && <p className="achado"><b>{rua || bairro}</b><span>{[rua && bairro, cidade].filter(Boolean).join(', ')}</span></p>}
        {area === 'confirmar' && <Aviso>Neste CEP a gente ainda confirma se consegue ir.</Aviso>}
      </div>
      <MapaDePerto casa={ponto} zoom={ponto ? 1.6 : 1.2} pecas={r.pecas} escolhida={escolha?.modo === 'escolhido' ? escolha.parceiroId : undefined} aoEscolher={escolherPessoa} />
    </div>
  );
}
