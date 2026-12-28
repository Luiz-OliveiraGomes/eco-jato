'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { nomeDoDia, textoDaJanela } from '@/dominio/agenda';
import { formatarCelular, formatarCep, soNumeros } from '@/dominio/area';
import { descreverPeca, tiposDePeca } from '@/dominio/catalogo';
import { ErroApp } from '@/dominio/erro';
import { textoDoValor } from '@/dominio/estimativa';
import { perderHorario, validarContato } from '@/dominio/rascunho';
import type { Contato as TipoContato, Endereco, TipoPeca } from '@/dominio/tipos';
import type { Profissional } from '@/parceiros/dominio/busca';
import { bairros } from '@/parceiros/dados/bairros';
import { acharBairro } from '@/parceiros/dominio/regras';
import { chaveDe, diasDaEscolha, enviarPedido, escolhaServe, horarioAindaLivre, juntarPeca, nomeDoPasso, ondeDe, passoQueFalta, passos, useTemQuemAtenda, useValor, type Passo } from '~/estado/pedido';
import { usePronto } from '~/estado/pronto';
import { useRascunho } from '~/estado/rascunho';
import { useSessao } from '~/estado/sessao';
import { Agenda } from '../Agenda';
import { Aviso, Campo, Espera, Falha } from '../Campos';
import { Icone } from '../Icone';
import { Pagina } from '../Pagina';
import { ImagemDaPeca } from '../Pecas';
import { Pessoas } from '../Pessoas';
import { Local } from './Local';
import { Pecas } from './Pecas';

const titulos: Record<Passo, string> = { pecas: 'O que vamos limpar?', local: 'Onde fica?', quem: 'Quem vai limpar?', horario: 'Qual horário?', contato: 'Quem recebe a gente?', revisao: 'Tudo certo?' };
const faltando: Record<Passo, string> = { pecas: 'Complete cada peça', local: 'Complete o CEP', quem: 'Escolha uma opção', horario: 'Escolha um horário', contato: 'Complete os dados', revisao: '' };

export function Agendar() {
  const router = useRouter();
  const busca = useSearchParams();
  const pronto = usePronto();
  const { rascunho: r, escolha, desejo, alterar } = useRascunho();
  const { dados: temAlguem, erro: semResposta, recarregar } = useTemQuemAtenda(r);
  const topo = useRef<HTMLDivElement>(null);
  const [tentou, setTentou] = useState(false);

  // Veio da página inicial tocando em uma peça: ela já entra no pedido, uma vez só.
  const tipo = busca.get('peca') as TipoPeca | null;
  const juntou = useRef(false);
  useEffect(() => {
    if (!pronto || !tipo || juntou.current) return;
    juntou.current = true;
    if (tiposDePeca.includes(tipo) && !useRascunho.getState().rascunho.pecas.some((p) => p.tipo === tipo)) juntarPeca(tipo);
    router.replace('/agendar', { scroll: false });
  }, [pronto, tipo, router]);

  // Sem ninguém da rede por perto, quem vai é a própria Eco Jato: não há o que escolher.
  const soEco = temAlguem === false;
  useEffect(() => { if (soEco && escolha?.modo !== 'eco') useRascunho.setState({ escolha: { modo: 'eco' } }); }, [soEco, escolha]);

  const lista = passos.filter((p) => p !== 'quem' || !soEco);
  const falta = passoQueFalta(r, escolha);
  const pedido = (busca.get('etapa') as Passo) ?? 'pecas';
  const quer = lista.includes(pedido) ? pedido : 'pecas';
  // Não dá para pular uma parte incompleta escrevendo o endereço da página.
  const passo = passos.indexOf(quer) > passos.indexOf(falta) ? falta : quer;
  const i = lista.indexOf(passo);
  const completo = passos.indexOf(falta) > passos.indexOf(passo) && (passo !== 'quem' || escolhaServe(escolha, r));
  const revisando = busca.get('de') === 'revisao';

  const ir = (p: Passo, de?: string) => {
    setTentou(false);
    router.push(`/agendar?etapa=${p}${de ? `&de=${de}` : ''}`, { scroll: false });
  };
  const antes = useRef(passo);
  useEffect(() => {
    if (antes.current === passo) return;
    antes.current = passo;
    scrollTo({ top: 0 });
    topo.current?.focus({ preventScroll: true });
  }, [passo]);
  const seguir = () => {
    if (!completo) return setTentou(true);
    ir(revisando && falta === 'revisao' ? 'revisao' : revisando ? falta : lista[i + 1]);
  };

  const conteudo: Record<Passo, () => ReactNode> = {
    pecas: () => <Pecas tentou={tentou} />,
    local: () => <Local />,
    quem: () => <Quem />,
    horario: () => (
      <Agenda chave={`${escolha?.modo === 'escolhido' ? escolha.parceiroId : 'eco'}${chaveDe(r)}`} buscar={() => diasDaEscolha(r, escolha)} escolhido={r.horario} desejo={desejo} aoEscolher={(h) => alterar((x) => ({ ...x, horario: h }))} />
    ),
    contato: () => <Contato tentou={tentou} />,
    revisao: () => <Revisao ir={(p) => ir(p, 'revisao')} />,
  };

  return (
    <Pagina classe="agendar sem-menu" titulo={titulos[passo]}>
      <div ref={topo} tabIndex={-1} className="foco-do-passo"><p className="so-leitor" aria-live="polite">Etapa {i + 1} de {lista.length}: {nomeDoPasso[passo]}</p></div>
      <ol className="trilha">
        {lista.map((p, n) => (
          <li key={p}><button type="button" aria-current={p === passo ? 'step' : undefined} data-feito={n < i || undefined} disabled={passos.indexOf(p) > passos.indexOf(falta)} onClick={() => ir(p)}>{nomeDoPasso[p]}</button></li>
        ))}
      </ol>
      <div className="agendar-corpo">
        <div className="agendar-etapa" key={passo}>
          {pronto ? conteudo[passo]() : <Espera altura={320} />}
          {!!semResposta && <Falha erro={semResposta} tentar={recarregar} />}
          {passo !== 'revisao' && (
            <div className="agendar-pe">
              {i > 0 && !revisando && <button type="button" className="botao vazado" onClick={() => ir(lista[i - 1])}>Voltar</button>}
              <button type="button" className="botao" aria-disabled={!completo} onClick={seguir}>{revisando && falta === 'revisao' ? 'Pronto' : 'Continuar'}</button>
              {tentou && !completo && <p className="erro" role="alert">{faltando[passo]}</p>}
            </div>
          )}
        </div>
        <Resumo />
      </div>
    </Pagina>
  );
}

/** O painel preto acompanha o pedido enquanto ele é montado. */
function Resumo() {
  const { rascunho: r, escolha } = useRascunho();
  const valor = useValor(r);
  const linhas: [string, string][] = [];
  if (r.endereco.bairro || r.endereco.cidade) linhas.push(['Onde', [r.endereco.rua, r.endereco.bairro || r.endereco.cidade].filter(Boolean).join(', ')]);
  if (escolha && r.endereco.cep) linhas.push(['Quem', escolha.modo === 'eco' ? 'Eco Jato escolhe' : escolha.nome]);
  if (r.horario) linhas.push(['Quando', `${nomeDoDia(r.horario.data, new Date())}, ${textoDaJanela(r.horario)}`]);
  return (
    <aside className="resumo escuro" aria-label="Seu pedido">
      <h2>Seu pedido</h2>
      <div className="resumo-cartao grao petroleo">
        {r.pecas.length ? <ul>{r.pecas.map((p) => <li key={p.id}><ImagemDaPeca tipo={p.tipo} /><span>{descreverPeca(p)}</span>{p.quantidade > 1 && <b>{p.quantidade}×</b>}</li>)}</ul> : <p>Toque nas peças para começar</p>}
      </div>
      {linhas.length > 0 && <div className="resumo-cartao grao barro"><dl>{linhas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>}
      <div className="resumo-valor"><strong>{textoDoValor(valor)}</strong><span>{valor.tipo === 'definido' ? 'Pago só depois da limpeza' : 'A gente confere e manda o valor'}</span></div>
    </aside>
  );
}

function Quem() {
  const { rascunho: r, escolha, alterar } = useRascunho();
  const { dados: temAlguem } = useTemQuemAtenda(r);
  const conhecido = !!acharBairro(r.endereco.bairro, r.endereco.cidade);
  const escolher = (p: Profissional) => {
    if (escolha?.modo !== 'escolhido' || escolha.parceiroId !== p.id) alterar(perderHorario);
    useRascunho.setState({ escolha: { modo: 'escolhido', parceiroId: p.id, nome: p.nome, cor: p.cor, fator: p.fator, especialidades: p.especialidades, x: p.x, y: p.y, alcanceKm: p.alcanceKm } });
  };
  const eco = () => {
    if (escolha?.modo !== 'eco') alterar(perderHorario);
    useRascunho.setState({ escolha: { modo: 'eco' } });
  };
  if (temAlguem === null) return <Espera altura={360} />;
  return (
    <div className="quem-vai">
      {!conhecido && (
        <div className="campo"><label htmlFor="bairro">Seu bairro não está no nosso mapa. Qual é o mais perto?</label>
          <select id="bairro" value="" onChange={(e) => { const b = bairros[Number(e.target.value)]; alterar((x) => ({ ...x, endereco: { ...x.endereco, bairro: b.nome, cidade: b.cidade } })); }}>
            <option value="" disabled>Escolher bairro</option>
            {bairros.map((b, n) => <option key={`${b.nome}${b.cidade}`} value={n}>{b.nome}, {b.cidade}</option>)}
          </select>
        </div>
      )}
      <button type="button" className="eco-escolhe grao escuro petroleo" aria-pressed={escolha?.modo === 'eco'} onClick={eco}>
        <span><b>A Eco Jato escolhe</b><span>Você aprova o nome antes da visita</span></span><span className="redondo claro"><Icone nome={escolha?.modo === 'eco' ? 'certo' : 'mais'} /></span>
      </button>
      <h2>Ou escolha você</h2>
      <Pessoas onde={ondeDe(r)} pecas={r.pecas} escolhida={escolha?.modo === 'escolhido' ? escolha.parceiroId : undefined} aoEscolher={escolher} />
    </div>
  );
}

function Contato({ tentou }: { tentou: boolean }) {
  const { rascunho: r, alterar } = useRascunho();
  const { contato, endereco } = r;
  const erros = tentou ? validarContato(contato, endereco) : {};
  const c = (v: Partial<TipoContato>) => alterar((x) => ({ ...x, contato: { ...x.contato, ...v } }));
  const e = (v: Partial<Endereco>) => alterar((x) => ({ ...x, endereco: { ...x.endereco, ...v } }));
  return (
    <div className="contato">
      <Campo rotulo="Nome" value={contato.nome} aoMudar={(nome) => c({ nome })} erro={erros.nome} autoComplete="name" maxLength={60} />
      <Campo rotulo="Celular" type="tel" inputMode="numeric" value={formatarCelular(contato.celular)} aoMudar={(t) => c({ celular: soNumeros(t, 11) })} erro={erros.celular} autoComplete="tel-national" />
      <Campo rotulo="Rua" value={endereco.rua} aoMudar={(rua) => e({ rua })} erro={erros.rua} autoComplete="address-line1" maxLength={120} />
      <Campo rotulo="Número" value={endereco.numero} aoMudar={(numero) => e({ numero })} erro={erros.numero} maxLength={10} />
      <Campo rotulo="Complemento" value={endereco.complemento} aoMudar={(complemento) => e({ complemento })} placeholder="Opcional" maxLength={60} />
    </div>
  );
}

function Revisao({ ir }: { ir: (p: Passo) => void }) {
  const router = useRouter();
  const { rascunho: r, escolha, alterar, concluir } = useRascunho();
  const temConta = useSessao((s) => !!s.conta);
  const valor = useValor(r);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [perdeu, setPerdeu] = useState(false);
  const ocupado = useRef(false);

  // Confere se a data continua livre para o tamanho atual do pedido.
  useEffect(() => {
    const s = useRascunho.getState();
    // Um envio sem resposta pode ter guardado este mesmo horário para nós.
    if (!s.rascunho.horario || s.rascunho.envio === 'incerto') return;
    let vivo = true;
    horarioAindaLivre(s.rascunho, s.escolha).then((livre) => vivo && !livre && setPerdeu(true), () => undefined);
    return () => { vivo = false; };
  }, []);

  const enviar = async () => {
    if (ocupado.current) return;
    if (!temConta) return router.push(`/entrar?volta=${encodeURIComponent('/agendar?etapa=revisao')}`);
    ocupado.current = true;
    setEnviando(true);
    setErro(null);
    try {
      const p = await enviarPedido(r, escolha);
      router.push(`/pedidos/ver?id=${p.id}&novo=1`);
      concluir();
    } catch (e) {
      if (e instanceof ErroApp && e.codigo === 'HORARIO_OCUPADO') setPerdeu(true);
      else {
        if (e instanceof ErroApp && e.codigo === 'SEM_RESPOSTA') alterar((x) => ({ ...x, envio: 'incerto' }));
        setErro(e);
      }
      ocupado.current = false;
      setEnviando(false);
    }
  };
  const jaChegou = erro instanceof ErroApp && erro.codigo === 'PEDIDO_JA_ENVIADO';
  const linhas: { passo: Passo; titulo: string; apoio?: string }[] = [
    { passo: 'pecas', titulo: r.pecas.map((p) => `${p.quantidade > 1 ? `${p.quantidade}× ` : ''}${descreverPeca(p)}`).join('; ') },
    { passo: 'quem', titulo: escolha?.modo === 'escolhido' ? escolha.nome : 'Eco Jato escolhe quem vai' },
    { passo: 'horario', titulo: r.horario ? nomeDoDia(r.horario.data, new Date()) : 'Escolha o horário', apoio: r.horario ? `Chegada ${textoDaJanela(r.horario)}` : undefined },
    { passo: 'contato', titulo: `${r.endereco.rua}, ${r.endereco.numero}`, apoio: [r.endereco.bairro, r.endereco.cidade, formatarCep(r.endereco.cep)].filter(Boolean).join(', ') },
    { passo: 'contato', titulo: r.contato.nome, apoio: formatarCelular(r.contato.celular) },
  ];
  return (
    <div className="revisao">
      {perdeu && <Aviso tom="atencao" acao={{ titulo: 'Escolher outro', fazer: () => { alterar(perderHorario); ir('horario'); } }}>Esse horário acabou de ser ocupado. O resto continua guardado.</Aviso>}
      <ul>
        {linhas.map((l, n) => <li key={n}><span><b>{l.titulo}</b>{l.apoio && <span>{l.apoio}</span>}</span><button type="button" className="redondo claro" onClick={() => ir(l.passo)} aria-label={`Mudar ${nomeDoPasso[l.passo].toLowerCase()}`}><Icone nome="editar" tamanho={20} /></button></li>)}
      </ul>
      <p className="revisao-valor"><strong>{textoDoValor(valor)}</strong><span>{valor.tipo === 'definido' ? 'Pago só depois da limpeza' : 'A gente confere e manda o valor'}</span></p>
      {jaChegou ? <Aviso tom="atencao" acao={{ titulo: 'Ver pedidos', fazer: () => { concluir(); router.push('/pedidos'); } }}>Este pedido já tinha chegado.</Aviso> : <Falha erro={erro} />}
      <button type="button" className="botao largo" disabled={enviando || perdeu} onClick={() => void enviar()}>{enviando ? 'Enviando' : !temConta ? 'Entrar para enviar' : erro ? 'Tentar de novo' : 'Enviar pedido'}</button>
      <p className="espera-texto">{temConta ? 'Enviar ainda não confirma a visita.' : 'Seu pedido continua guardado aqui.'}</p>
    </div>
  );
}
