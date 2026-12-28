'use client';
import Link from 'next/link';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { encerrado, passosDoPedido } from '@/dominio/situacao';
import type { Pedido } from '@/dominio/tipos';
import { textoComParceiro as textos } from '@/parceiros/dominio/nomes';
import { useConsulta } from '~/estado/consulta';
import { passoQueFalta } from '~/estado/pedido';
import { useRascunho } from '~/estado/rascunho';
import { servidor } from '~/estado/servidor';
import { useSessao } from '~/estado/sessao';
import { Espera, Falha } from '../Campos';
import { Icone } from '../Icone';
import { Pagina } from '../Pagina';
import { ImagemDaPeca } from '../Pecas';

const cores = ['petroleo', 'barro', 'ardosia', 'oliva'];
export function Pedidos() {
  const { dados, erro, recarregar } = useConsulta(servidor.cliente.pedidos);
  const { rascunho: r, escolha } = useRascunho();
  const temConta = useSessao((s) => !!s.conta);
  const abertos = dados?.filter((p) => !encerrado(p.situacao)) ?? [], antigos = dados?.filter((p) => encerrado(p.situacao)) ?? [];
  return (
    <Pagina titulo="Pedidos" ao_lado={<Link href="/agendar" className="botao">Agendar visita</Link>}>
      <Falha erro={erro} tentar={recarregar} />
      {r.pecas.length > 0 && (
        <Link className="continuar" href={`/agendar?etapa=${passoQueFalta(r, escolha)}`}><Icone nome="editar" /><span><b>Continuar pedido</b><span>{resumirPecas(r.pecas)}, ainda não enviado</span></span><span className="redondo gira"><Icone nome="seta" /></span></Link>
      )}
      {!dados && !erro && <Espera altura={300} />}
      {dados && !dados.length && (
        <div className="vazio"><img src="/pecas/sofa-limpo.webp" alt="" width={1500} height={1000} /><h2>Nenhum pedido ainda</h2>
          {temConta ? <Link href="/agendar" className="botao">Fazer um pedido</Link> : <Link href="/entrar" className="botao">Entrar para ver os seus</Link>}</div>
      )}
      <div className="bilhetes">{abertos.map((p, i) => <Bilhete key={p.id} p={p} cor={cores[i % 4]} />)}</div>
      {antigos.length > 0 && (
        <section className="antigos"><h2>Anteriores</h2>
          <ul>{antigos.map((p) => <li key={p.id}><Link href={`/pedidos/ver?id=${p.id}`}><ImagemDaPeca tipo={p.pecas[0].tipo} /><span><b>{resumirPecas(p.pecas)}</b><span>{nomeDoDia(p.horario.data, new Date())}. {textos[p.situacao].titulo}</span></span><span className="redondo gira"><Icone nome="seta" /></span></Link></li>)}</ul>
        </section>
      )}
    </Pagina>
  );
}
function Bilhete({ p, cor }: { p: Pedido; cor: string }) {
  return (
    <Link href={`/pedidos/ver?id=${p.id}`} className={`bilhete grao escuro ${cor}`}>
      <span className="bilhete-topo"><b>{textos[p.situacao].titulo}</b><span>{p.numero}</span></span>
      <strong>{nomeDoDia(p.horario.data, new Date())}</strong><span>{textoDaJanela(p.horario)}</span>
      <Andamento p={p} />
      <span className="bilhete-pe"><span>{resumirPecas(p.pecas)}</span><span className="redondo claro gira"><Icone nome="seta" /></span></span>
    </Link>
  );
}
export function Andamento({ p }: { p: Pedido }) {
  const passos = passosDoPedido(p.situacao);
  if (p.situacao === 'cancelado' || p.situacao === 'nao_realizado') return null;
  const atual = passos.find((x) => x.estado === 'atual') ?? passos[4];
  return <span className="andamento" role="img" aria-label={`Etapa: ${atual.nome}`}>{passos.map((x) => <i key={x.nome} data-estado={x.estado}><small>{x.nome}</small></i>)}</span>;
}
