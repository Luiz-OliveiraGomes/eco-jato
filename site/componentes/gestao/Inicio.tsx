'use client';
import { useState } from 'react';
import { dataLocal, somarDias, textoDaJanela } from '@/dominio/agenda';
import { resumirPecas } from '@/dominio/catalogo';
import { formatarReais } from '@/dominio/estimativa';
import type { CandidaturaDaGestao } from '@/parceiros/dominio/candidatura';
import type { PedidoDaGestao } from '~/estado/gestao';
import { Icone, type NomeIcone } from '../Icone';
import { Monograma } from '../Perto';
import type { Aba, Tudo } from './Gestao';

const marcadas = ['confirmado', 'a_caminho', 'no_local', 'em_andamento', 'concluido'];
const centavos = (l: PedidoDaGestao[]) => l.reduce((s, { pedido: p }) => s + (p.valor.tipo === 'definido' ? p.valor.centavos : 0), 0);
const doDia = (data: string, o: Intl.DateTimeFormatOptions) => new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', o);
const semPonto = (t: string) => t.replace('.', '');

/** O dia da empresa: o que espera resposta, a semana e o dinheiro. Tudo vem dos pedidos de verdade. */
export function Inicio({ nome, tudo, novos, paraAnalisar, total, ir }: { nome: string; tudo: Tudo; novos: PedidoDaGestao[]; paraAnalisar: CandidaturaDaGestao[]; total: number; ir: (a: Aba, id?: string) => void }) {
  const hoje = dataLocal(new Date()), semana = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i));
  const [dia, setDia] = useState(hoje);
  const visitas = (data: string) => tudo.pedidos.filter((x) => x.pedido.horario.data === data && marcadas.includes(x.pedido.situacao)).sort((a, b) => a.pedido.horario.inicio - b.pedido.horario.inicio);
  const receber = tudo.pedidos.filter((x) => x.pedido.situacao === 'concluido' && !x.recebido);
  const recebidos = tudo.pedidos.filter((x) => x.recebido && dataLocal(new Date(x.recebido.em)).slice(0, 7) === hoje.slice(0, 7));
  const ativos = tudo.parceiros.filter((x) => !x.parceiro.pausado), noDia = visitas(dia);
  const itens: { id: string; icone: NomeIcone; titulo: string; apoio: string; abrir: () => void }[] = [
    ...novos.map(({ pedido: p }) => ({ id: p.id, icone: 'pedidos' as const, titulo: `Pedido de ${p.contato.nome}`, apoio: `${resumirPecas(p.pecas)}, ${p.endereco.bairro}`, abrir: () => ir('pedidos') })),
    ...paraAnalisar.map((c) => ({ id: c.id, icone: 'escudo' as const, titulo: `${c.dados.nome} quer ser parceiro`, apoio: `${c.dados.bairro}, ${c.dados.cidade}`, abrir: () => ir('aprovacoes', c.id) })),
    ...tudo.pagamentos.abertos.map((x) => ({ id: x.id, icone: 'carteira' as const, titulo: `${x.nome} pediu ${formatarReais(x.centavos)}`, apoio: 'Fazer o Pix e marcar', abrir: () => ir('pagamentos') })),
    ...tudo.pagamentos.idas.map((x) => ({ id: `ida-${x.id}`, icone: 'carteira' as const, titulo: `Ida perdida de ${x.nome}`, apoio: `${x.numero}, ${formatarReais(x.centavos)}`, abrir: () => ir('pagamentos') })),
    ...tudo.exclusoes.map((x) => ({ id: x.id, icone: 'saida' as const, titulo: `${x.nome} pediu para excluir a conta`, apoio: x.visitasAbertas || x.aReceber ? 'Tem algo em aberto' : 'Nada em aberto', abrir: () => ir('contas') })),
  ];
  const partes = [[novos.length, 'pedido', 'pedidos'], [paraAnalisar.length, 'cadastro de parceiro', 'cadastros de parceiro'], [tudo.pagamentos.abertos.length + tudo.pagamentos.idas.length, 'pagamento a parceiro', 'pagamentos a parceiros'], [tudo.exclusoes.length, 'exclusão de conta', 'exclusões de conta']] as const;
  return (
    <div className="inicio">
      <section className="faixa">
        <div>
          <h2>{total ? `${nome.split(' ')[0]}, tem ${total === 1 ? 'uma coisa' : `${total} coisas`} esperando você` : 'Tudo em dia por aqui'}</h2>
          <p>{total ? partes.filter(([n]) => n > 0).map(([n, um, varios]) => `${n} ${n === 1 ? um : varios}`).join(', ') : 'Pedidos novos, cadastros de parceiro e pedidos de exclusão aparecem aqui.'}</p>
        </div>
        {itens[0] && <button type="button" className="botao agua" onClick={itens[0].abrir}>Resolver agora</button>}
      </section>
      <div className="numeros">
        <button type="button" onClick={() => ir('pedidos')}><span>A receber</span><strong>{formatarReais(centavos(receber))}</strong></button>
        <button type="button" onClick={() => ir('pedidos')}><span>Recebido em {doDia(hoje, { month: 'long' })}</span><strong>{formatarReais(centavos(recebidos))}</strong></button>
        <button type="button" onClick={() => ir('parceiros')}><span>{ativos.length === 1 ? 'Parceiro ativo' : 'Parceiros ativos'}</span><strong>{ativos.length}</strong>{ativos.length > 0 && <span className="rostos">{ativos.slice(0, 4).map(({ parceiro: q }) => <Monograma key={q.id} nome={q.nome} cor={q.cor} foto={q.foto} />)}</span>}</button>
      </div>
      <section className="cartao esperando">
        <h2>Esperando você</h2>
        {!itens.length && <p className="motivo">Nada por enquanto.</p>}
        <ul>{itens.slice(0, 6).map((x) => <li key={x.id}><span className="bolha"><Icone nome={x.icone} /></span><div><strong>{x.titulo}</strong><p>{x.apoio}</p></div><button type="button" className="botao pequeno" aria-label={`Abrir: ${x.titulo}`} onClick={x.abrir}>Abrir</button></li>)}</ul>
        {itens.length > 6 && <p className="motivo">E mais {itens.length - 6} nas outras telas.</p>}
      </section>
      <section className="cartao semana">
        <h2>{doDia(dia, { month: 'long', year: 'numeric' })}</h2>
        <div className="dias" role="group" aria-label="Dias da semana">
          {semana.map((d) => { const n = visitas(d).length; return <button key={d} type="button" aria-pressed={d === dia} aria-label={`${doDia(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} ${n === 1 ? 'visita' : 'visitas'}`} onClick={() => setDia(d)}><span>{semPonto(doDia(d, { weekday: 'short' }))}</span><strong>{Number(d.slice(8))}</strong><i data-tem={n > 0} /></button>; })}
        </div>
        {!noDia.length && <p className="motivo">Nenhuma visita {dia === hoje ? 'hoje' : 'neste dia'}.</p>}
        <ul>{noDia.map(({ pedido: p, rede }) => <li key={p.id}><div><strong>{textoDaJanela(p.horario)}, {p.contato.nome.split(' ')[0]}</strong><p>{resumirPecas(p.pecas)}, {p.endereco.bairro}</p><p>{rede ? rede.parceiro?.nome ?? 'Sem parceiro' : 'Nossa equipe'}</p></div></li>)}</ul>
      </section>
    </div>
  );
}
