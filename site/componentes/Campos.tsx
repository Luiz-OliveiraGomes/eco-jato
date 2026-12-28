'use client';
import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { mensagemDe } from '@/dominio/erro';
import { Icone } from './Icone';

type Item<T> = { valor: T; nome: string };
export function Escolha<T extends string>({ titulo, itens, marcados, aoMudar }: { titulo: string; itens: Item<T>[]; marcados: T[]; aoMudar: (v: T) => void }) {
  return (
    <fieldset className="escolha">
      <legend>{titulo}</legend>
      <div>{itens.map((i) => <button key={i.valor} type="button" aria-pressed={marcados.includes(i.valor)} onClick={() => aoMudar(i.valor)}>{i.nome}</button>)}</div>
    </fieldset>
  );
}
export function Campo({ rotulo, erro, aoMudar, longo, ...resto }: { rotulo: string; erro?: string; aoMudar: (t: string) => void; longo?: boolean } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
  const id = useId();
  const comum = { id, 'aria-invalid': !!erro, 'aria-describedby': erro ? `${id}e` : undefined };
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {longo ? <textarea {...comum} rows={3} value={resto.value} maxLength={resto.maxLength} placeholder={resto.placeholder} onChange={(e) => aoMudar(e.target.value)} />
        : <input {...comum} {...resto} onChange={(e) => aoMudar(e.target.value)} />}
      {erro && <p id={`${id}e`} className="erro">{erro}</p>}
    </div>
  );
}
export function Aviso({ tom = 'neutro', children, acao }: { tom?: 'neutro' | 'atencao' | 'erro' | 'certo'; children: ReactNode; acao?: { titulo: string; fazer: () => void } }) {
  return <div className={`aviso ${tom}`} role={tom === 'erro' ? 'alert' : 'status'}><p>{children}</p>{acao && <button type="button" className="texto-botao" onClick={acao.fazer}>{acao.titulo}</button>}</div>;
}
export const Falha = ({ erro, tentar }: { erro: unknown; tentar?: () => void }) => (erro ? <Aviso tom="erro" acao={tentar && { titulo: 'Tentar de novo', fazer: tentar }}>{mensagemDe(erro)}</Aviso> : null);
export const Espera = ({ altura = 160 }: { altura?: number }) => <div className="espera-bloco" style={{ height: altura }} aria-busy="true"><span className="so-leitor">Carregando</span></div>;

/** Folha sobre a página. Fecha no botão, no Esc e ao tocar fora. */
export function Folha({ aberta, titulo, fechar, children, larga }: { aberta: boolean; titulo: string; fechar: () => void; children: ReactNode; larga?: boolean }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (aberta && !d.current?.open) d.current?.showModal();
    if (!aberta && d.current?.open) d.current.close();
  }, [aberta]);
  return (
    <dialog ref={d} className={`folha${larga ? ' larga' : ''}`} aria-label={titulo} onClose={fechar} onClick={(e) => e.target === e.currentTarget && fechar()}>
      {aberta && <div className="folha-corpo"><header><h2>{titulo}</h2><button type="button" className="redondo claro" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" /></button></header>{children}</div>}
    </dialog>
  );
}
