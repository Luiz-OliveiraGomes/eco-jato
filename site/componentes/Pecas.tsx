'use client';
import { useEffect, useState } from 'react';
import { descreverPeca } from '@/dominio/catalogo';
import type { Foto, TipoPeca } from '@/dominio/tipos';
import { lerFoto } from '~/estado/fotos';
import { Icone } from './Icone';

const imagens: Partial<Record<TipoPeca, string>> = { sofa: 'sofa-limpo', colchao: 'colchao', poltrona: 'poltrona', tapete: 'tapete', banco: 'banco', cadeirinha: 'cadeirinha', cadeira: 'cadeira', puff: 'puff' };
export function ImagemDaPeca({ tipo }: { tipo: TipoPeca }) {
  const img = imagens[tipo];
  return <span className={`imagem-peca ${tipo}`} aria-hidden>{img ? <img src={`/pecas/${img}.webp`} alt="" width={900} height={tipo === 'sofa' ? 600 : 900} /> : <Icone nome="mais" tamanho={26} />}</span>;
}
export function LinhaDaPeca({ peca, children }: { peca: Parameters<typeof descreverPeca>[0] & { tipo: TipoPeca; quantidade: number }; children?: React.ReactNode }) {
  return <li className="linha-peca"><ImagemDaPeca tipo={peca.tipo} /><span>{descreverPeca(peca)}</span>{peca.quantidade > 1 && <b>{peca.quantidade}×</b>}{children}</li>;
}

export function Miniatura({ foto, nome, tirar }: { foto: Foto; nome: string; tirar?: () => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!foto.uri.startsWith('foto:')) return;
    let url = '', vivo = true;
    lerFoto(foto.uri).then((b) => { if (b && vivo) setSrc((url = URL.createObjectURL(b))); }).catch(() => undefined);
    return () => { vivo = false; URL.revokeObjectURL(url); };
  }, [foto.uri]);
  return (
    <span className="miniatura">
      {src && <img src={src} alt={nome} />}
      {tirar && <button type="button" onClick={tirar} aria-label={`Tirar ${nome}`}><Icone nome="fechar" tamanho={16} /></button>}
    </span>
  );
}
