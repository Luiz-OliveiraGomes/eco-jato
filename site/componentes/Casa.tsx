'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { nomeDoDia } from '@/dominio/agenda';
import { descreverPeca } from '@/dominio/catalogo';
import { textoDaSituacao } from '@/dominio/situacao';
import { useConsulta } from '~/estado/consulta';
import { juntarPeca } from '~/estado/pedido';
import { servidor } from '~/estado/servidor';
import { Campo, Espera, Falha, Folha } from './Campos';
import { Pagina } from './Pagina';
import { ImagemDaPeca } from './Pecas';

export function Casa() {
  const router = useRouter();
  const { dados, erro, recarregar } = useConsulta(async () => ({ moveis: await servidor.cliente.moveis(), pedidos: await servidor.cliente.pedidos() }));
  const [qual, setQual] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [falha, setFalha] = useState<unknown>(null);
  const m = dados?.moveis.find((x) => x.id === qual);
  const historico = m ? dados!.pedidos.filter((p) => p.pecas.some((x) => x.movelId === m.id)) : [];
  const salvar = async () => {
    if (!m) return;
    try { await servidor.cliente.renomearMovel(m.id, nome.trim() || m.apelido); setQual(null); setFalha(null); recarregar(); } catch (e) { setFalha(e); }
  };
  return (
    <Pagina titulo="Minha casa">
      <Falha erro={erro} tentar={recarregar} />
      {!dados && !erro && <Espera altura={320} />}
      {dados && !dados.moveis.length && <div className="vazio"><img src="/pecas/poltrona.webp" alt="" width={900} height={900} /><h2>Sua casa começa aqui</h2><p>Cada peça limpa fica guardada, com nome e histórico.</p><Link href="/agendar" className="botao orcar">Solicitar orçamento</Link></div>}
      <ul className="moveis">{dados?.moveis.map((x) => <li key={x.id}><button type="button" onClick={() => { setQual(x.id); setNome(x.apelido); }}><ImagemDaPeca tipo={x.tipo} /><b>{x.apelido}</b><span>{descreverPeca(x)}</span></button></li>)}</ul>
      <Folha aberta={!!m} titulo={m?.apelido ?? ''} fechar={() => setQual(null)}>
        {m && (<>
          <button type="button" className="botao largo" onClick={() => { juntarPeca(m.tipo, { opcoes: m.opcoes, movelId: m.id }); router.push('/agendar'); }}>Solicitar orçamento</button>
          <Campo rotulo="Como você chama?" value={nome} aoMudar={setNome} maxLength={40} /><Falha erro={falha} />
          {nome.trim() !== m.apelido && nome.trim() && <button type="button" className="botao vazado" onClick={() => void salvar()}>Salvar nome</button>}
          <h3>Histórico</h3>
          <ul className="ajudas">{historico.map((p) => <li key={p.id}><Link href={`/pedidos/ver?id=${p.id}`}><b>{nomeDoDia(p.horario.data, new Date())}</b><span>{textoDaSituacao[p.situacao].titulo}</span></Link></li>)}</ul>
        </>)}
      </Folha>
    </Pagina>
  );
}
