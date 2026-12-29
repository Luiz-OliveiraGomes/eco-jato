'use client';
import { useState } from 'react';
import { formatarCelular } from '@/dominio/area';
import { formatarReais } from '@/dominio/estimativa';
import { gestao } from '~/estado/gestao';
import type { PedidoDeExclusao } from '~/servidor/exclusoes';
import { Falha, Folha } from '../Campos';

const dia = (v: string) => new Date(v).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** O que precisa ser resolvido antes. Vazio: pode excluir. */
const impede = (x: PedidoDeExclusao) => [
  x.visitasAbertas > 0 && conta(x.visitasAbertas, 'pedido em aberto', 'pedidos em aberto'),
  x.aReceber > 0 && conta(x.aReceber, 'pagamento a receber', 'pagamentos a receber'),
  !!x.parceiro?.visitas && `${conta(x.parceiro.visitas, 'visita marcada', 'visitas marcadas')} como parceiro`,
  !!x.parceiro?.saldo && `${formatarReais(x.parceiro.saldo)} a pagar como parceiro`,
  !!x.parceiro?.pendentes && `${conta(x.parceiro.pendentes, 'serviço feito que o cliente não pagou', 'serviços feitos que o cliente não pagou')}`,
].filter((v): v is string => !!v);

/** Quem pediu para sair. O pedido vem do site ou do aplicativo. */
export function Contas({ lista, recarregar, verPedidos }: { lista: PedidoDeExclusao[]; recarregar: () => void; verPedidos: () => void }) {
  const [quem, setQuem] = useState<PedidoDeExclusao | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState<unknown>(null);
  const agir = async (acao: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(true);
    setFalha(null);
    try { await acao(); setQuem(null); } catch (e) { setFalha(e); }
    setOcupado(false);
    recarregar();
  };
  if (!lista.length) return <div className="vazio"><h2>Ninguém pediu para sair</h2><p>Quem pede a exclusão da conta, no site ou no aplicativo, aparece aqui.</p></div>;
  return (
    <>
      {!quem && <Falha erro={falha} />}
      <div className="gestao-lista">
        {lista.map((x) => {
          const falta = impede(x);
          return (
            <article key={x.id} className="cartao">
              <header><div><h3>{x.nome}</h3><p className="motivo">{x.celular ? formatarCelular(x.celular) : 'Entrou por Google, Apple ou Facebook'}</p></div><span>Pediu em {dia(x.pedidaEm)}</span></header>
              <p>{x.pedidos ? conta(x.pedidos, 'pedido feito', 'pedidos feitos') : 'Nunca fez pedido'}{x.parceiro && `. Também é parceiro: ${x.parceiro.nome}`}{x.emAnalise && '. Tem cadastro de parceiro em análise'}</p>
              {falta.length > 0 ? <p className="erro">Antes, resolva: {falta.join(', ')}.</p> : <p className="motivo">Nada em aberto. Pode excluir.</p>}
              <div className="acoes">
                {x.visitasAbertas || x.aReceber
                  ? <button type="button" className="botao" onClick={verPedidos}>Ver pedidos</button>
                  : <button type="button" className="botao" disabled={falta.length > 0 || ocupado} onClick={() => { setFalha(null); setQuem(x); }}>Excluir conta</button>}
                <button type="button" className="texto-botao" disabled={ocupado} onClick={() => void agir(() => gestao.manterConta(x.id))}>A pessoa desistiu</button>
              </div>
            </article>
          );
        })}
      </div>
      <Folha aberta={!!quem} titulo={`Excluir a conta de ${quem?.nome ?? ''}?`} fechar={() => setQuem(null)}>
        <p>Saem o nome, o celular, o endereço, as fotos{quem?.parceiro ? ', o cadastro de parceiro' : ''} e os móveis guardados. Dos pedidos antigos ficam só valor, data, peças e bairro. Não dá para desfazer.</p>
        <Falha erro={falha} />
        <div className="lado-a-lado"><button type="button" className="botao vazado perigo" disabled={ocupado} onClick={() => quem && void agir(() => gestao.excluirConta(quem.id))}>{ocupado ? 'Excluindo' : 'Excluir de vez'}</button><button type="button" className="texto-botao" onClick={() => setQuem(null)}>Voltar</button></div>
      </Folha>
    </>
  );
}
