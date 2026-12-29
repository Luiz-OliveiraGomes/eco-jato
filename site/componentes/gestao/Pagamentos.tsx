'use client';
import { useState } from 'react';
import { formatarCelular } from '@/dominio/area';
import { formatarReais } from '@/dominio/estimativa';
import { gestao } from '~/estado/gestao';
import type { PagamentosDaGestao } from '~/servidor/pedidos';
import { Aviso, Campo, Falha, Folha } from '../Campos';

type Aberto = PagamentosDaGestao['abertos'][number];
const dia = (v: string) => new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

/** O que a empresa deve aos parceiros. O Pix é feito no banco da empresa; aqui só se marca. */
export function Pagamentos({ dados, recarregar }: { dados: PagamentosDaGestao; recarregar: () => void }) {
  const [quem, setQuem] = useState<{ de: Aberto; pago: boolean } | null>(null);
  const [motivo, setMotivo] = useState('');
  const [copiado, setCopiado] = useState('');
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
  const abrir = (de: Aberto, pago: boolean) => { setFalha(null); setMotivo(''); setQuem({ de, pago }); };
  const copiar = (x: Aberto) => navigator.clipboard.writeText(x.pix).then(() => setCopiado(x.id), () => setCopiado(''));
  const { abertos, feitos, saldos, idas } = dados;
  if (!abertos.length && !feitos.length && !saldos.length && !idas.length) return <div className="vazio"><h2>Nada a pagar</h2><p>Quando um cliente paga um serviço feito por parceiro, a parte dele aparece aqui.</p></div>;
  return (
    <>
      {!quem && <Falha erro={falha} />}
      {abertos.length > 0 && <section><h2>Esperando seu Pix ({abertos.length})</h2><div className="gestao-lista">
        {abertos.map((x) => (
          <article key={x.id} className="cartao">
            <header><div><h3>{x.nome}</h3><p className="motivo">{x.celular && `${formatarCelular(x.celular)}. `}{x.protocolo}</p></div><span>Pediu em {dia(x.criadoEm)}</span></header>
            <dl className="linhas-valor">
              <div><dt>Valor</dt><dd>{formatarReais(x.centavos)}</dd></div>
              <div><dt>Chave Pix</dt><dd className="chave">{x.pix}</dd></div>
              <div><dt>Titular</dt><dd>{x.titular}, {x.instituicao}</dd></div>
            </dl>
            {x.trocouEm && <Aviso tom="atencao">Chave cadastrada em {dia(x.trocouEm)}. Confirme com {x.nome.split(' ')[0]} por telefone antes de pagar.</Aviso>}
            <div className="acoes">
              <button type="button" className="botao" disabled={ocupado} onClick={() => abrir(x, true)}>Já fiz o Pix</button>
              <button type="button" className="botao vazado" onClick={() => void copiar(x)}>{copiado === x.id ? 'Chave copiada' : 'Copiar chave'}</button>
              <button type="button" className="texto-botao" disabled={ocupado} onClick={() => abrir(x, false)}>Não deu certo</button>
            </div>
          </article>
        ))}
      </div></section>}
      {idas.length > 0 && <section><h2>Idas perdidas ({idas.length})</h2><div className="gestao-lista">
        {idas.map((x) => (
          <article key={x.id} className="cartao">
            <header><div><h3>{x.nome}</h3><p className="motivo">{x.numero}, {dia(x.data)}</p></div><span>{formatarReais(x.centavos)}</span></header>
            <p>Foi até o cliente e não conseguiu atender. A ida entra no saldo só com a sua liberação.</p>
            <div className="acoes"><button type="button" className="botao" disabled={ocupado} onClick={() => void agir(() => gestao.liberarIda(x.id))}>Liberar {formatarReais(x.centavos)}</button></div>
          </article>
        ))}
      </div></section>}
      {saldos.length > 0 && <section><h2>Saldo dos parceiros</h2><dl className="lista-simples">{saldos.map((x) => <div key={x.id}><dt>{x.nome}</dt><dd>{formatarReais(x.centavos)}, ainda não pediu</dd></div>)}</dl></section>}
      {feitos.length > 0 && <section><h2>Últimos</h2><dl className="lista-simples">{feitos.map((x) => <div key={x.id}><dt>{x.nome}, {formatarReais(x.centavos)}</dt><dd>{x.estado === 'enviado' ? 'Pago' : 'Não saiu'} em {dia(x.mudouEm)}. {x.destino}. {x.protocolo}{x.motivo && `. ${x.motivo}`}</dd></div>)}</dl></section>}
      <Folha aberta={!!quem} titulo={quem?.pago ? `Você já mandou ${formatarReais(quem.de.centavos)} para ${quem.de.nome}?` : 'O Pix não saiu?'} fechar={() => setQuem(null)}>
        <p>{quem?.pago ? 'Marque só depois de o banco confirmar. O parceiro vê como pago e não dá para desfazer.' : 'O valor volta para o saldo do parceiro, e ele pode pedir de novo.'}</p>
        {quem && !quem.pago && <Campo rotulo="O que aconteceu" placeholder="A chave não existe" maxLength={120} value={motivo} aoMudar={setMotivo} />}
        <Falha erro={falha} />
        <div className="lado-a-lado"><button type="button" className="botao" disabled={ocupado} onClick={() => quem && void agir(() => gestao.pagar(quem.de.id, quem.pago, motivo.trim()))}>{ocupado ? 'Guardando' : quem?.pago ? 'Sim, já mandei' : 'Devolver ao saldo'}</button><button type="button" className="texto-botao" onClick={() => setQuem(null)}>Voltar</button></div>
      </Folha>
    </>
  );
}
