import Link from 'next/link';
import { Icone } from '~/componentes/Icone';
import { Area } from '~/componentes/inicio/Area';
import { Avaliacoes } from '~/componentes/inicio/Avaliacoes';
import { Oferta } from '~/componentes/inicio/Combo';
import { Datas } from '~/componentes/inicio/Datas';
import { Flutuante } from '~/componentes/inicio/Flutuante';
import { Limpeza } from '~/componentes/inicio/Limpeza';
import { Trabalhos } from '~/componentes/inicio/Trabalhos';
import { Rodape } from '~/componentes/Rodape';
import { Topo } from '~/componentes/Topo';
import { desde } from '@/dominio/precos';
import './inicio.css';

const pecas = [
  { tipo: 'sofa', nome: 'Sofá', img: 'sofa-limpo' }, { tipo: 'colchao', nome: 'Colchão', img: 'colchao' }, { tipo: 'poltrona', nome: 'Poltrona', img: 'poltrona' },
  { tipo: 'tapete', nome: 'Tapete', img: 'tapete' }, { tipo: 'cadeira', nome: 'Cadeira de jantar', img: 'cadeira' }, { tipo: 'banco', nome: 'Bancos do carro', img: 'banco' },
  { tipo: 'cadeirinha', nome: 'Cadeira de bebê', img: 'cadeirinha' }, { tipo: 'puff', nome: 'Puff', img: 'puff' },
] as const;
const perguntas = [
  ['O valor pode mudar?', 'Pode, se tiver urina de pet, mofo, sujeira pesada ou medida fora da tabela. Nesses casos a gente avalia antes, e nada é marcado sem você aceitar.'],
  ['Tem desconto para mais de uma peça?', 'Tem. Cama de casal com sofá de 2 lugares já sai com 15%. Nas outras combinações, a gente confirma o desconto antes da visita.'],
  ['Preciso mandar foto?', 'Só se a peça tiver mancha ou rasgo. Se preferir, descreva com palavras ou deixe para a gente ver na hora.'],
  ['Posso mudar o dia?', 'Pode, pela página do pedido, até a equipe sair para a sua casa.'],
  ['A mancha sai toda?', 'Depende do tecido, do que caiu e de há quanto tempo está ali. A gente avalia antes de começar.'],
];

export default function Inicio() {
  return (
    <>
      <div className="moldura abertura">
        <Topo />
        <main id="conteudo" className="abertura-corpo">
          <div className="abertura-texto">
            <h1>Seu estofado merece uma limpeza de verdade!</h1>
            <p>Higienização profissional de sofás, colchões e outros estofados, na sua casa, em Natal e região.</p>
            <Link href="/agendar" className="botao orcar" data-orcar>Solicitar orçamento</Link>
          </div>
          <Limpeza />
          <Oferta />
          <Link href="/sos" className="socorro grao escuro">
            <span>Derramou agora?</span>
            <strong>Veja o que fazer antes de esfregar</strong>
            <span className="redondo claro gira"><Icone nome="seta" /></span>
          </Link>
        </main>
      </div>

      <section className="moldura pecas" aria-labelledby="t-pecas">
        <h2 id="t-pecas">O que a gente limpa</h2>
        <div className="pecas-grade">
          {pecas.map((p) => (
            <Link key={p.tipo} href={`/agendar?peca=${p.tipo}`} className={`peca ${p.tipo}`}>
              <img src={`/pecas/${p.img}.webp`} alt="" width={900} height={p.tipo === 'sofa' ? 600 : 900} loading="lazy" />
              <h3>{p.nome}</h3><p>{desde(p.tipo)}</p><span className="redondo gira"><Icone nome="seta" /></span>
            </Link>
          ))}
          <Link href="/agendar?peca=outro" className="peca outra grao escuro">
            <h3>Tem outra peça? Conte qual é</h3><span className="redondo claro gira"><Icone nome="seta" /></span>
          </Link>
        </div>
      </section>

      <Trabalhos />

      <Avaliacoes />

      <section className="moldura caminho escuro" aria-labelledby="t-caminho">
        <div className="caminho-aba"><h2 id="t-caminho">Como funciona</h2></div>
        <ol>
          <li className="grao petroleo"><h3>Você monta o pedido e vê o valor</h3><div className="recorte"><b>Sofá simples, 3 lugares</b><span>R$ 180</span></div></li>
          <li className="grao barro"><h3>A gente vai até a sua casa</h3><div className="recorte"><b>Terça, entre 9h e 10h</b><span>Você só escolhe o dia</span></div></li>
          <li className="grao oliva"><h3>Você paga depois da limpeza</h3><div className="recorte"><b>Pix, débito ou crédito</b><span>Nada é marcado sem você aceitar</span></div></li>
        </ol>
      </section>

      <section className="moldura minha" aria-labelledby="t-minha">
        <div className="minha-texto"><h2 id="t-minha">Da próxima vez, é só escolher o dia</h2><p>Cada móvel limpo fica guardado em Minha casa, com nome.</p><Link href="/casa" className="botao vazado">Abrir Minha casa</Link></div>
        <ul>
          {[['Sofá da sala', 'sofa-limpo'], ['Cama do quarto', 'colchao'], ['Poltrona da varanda', 'poltrona']].map(([nome, img]) => (
            <li key={nome}><img src={`/pecas/${img}.webp`} alt="" loading="lazy" width={900} height={900} /><b>{nome}</b></li>
          ))}
        </ul>
      </section>

      <Area />

      <section className="moldura duvidas" aria-labelledby="t-duvidas">
        <h2 id="t-duvidas">Antes de pedir</h2>
        <div>{perguntas.map(([p, r]) => <details key={p} name="duvida"><summary>{p}<Icone nome="mais" /></summary><p>{r}</p></details>)}</div>
      </section>

      <section className="moldura fim grao escuro" aria-labelledby="t-fim">
        <h2 id="t-fim">Qual dia fica bom para você?</h2>
        <div data-orcar><Datas /></div>
      </section>
      <Rodape />
      <Flutuante />
    </>
  );
}
