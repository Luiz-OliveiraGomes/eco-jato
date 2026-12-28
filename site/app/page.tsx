import Link from 'next/link';
import { Icone } from '~/componentes/Icone';
import { AntesDepois } from '~/componentes/inicio/AntesDepois';
import { Area } from '~/componentes/inicio/Area';
import { Datas } from '~/componentes/inicio/Datas';
import { Limpeza } from '~/componentes/inicio/Limpeza';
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
  ['Quanto custa?', 'Você vê o valor enquanto escolhe as peças. Urina de pet, mofo, sujeira pesada e medidas fora da tabela a gente avalia antes. Nada é marcado sem você aceitar.'],
  ['Tem desconto para mais de uma peça?', 'Pode ter 15% nas peças que entram no combo. A gente confirma antes da visita.'],
  ['Quando eu pago?', 'Só depois do serviço. Nada é cobrado antes da limpeza.'],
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
            <h1>Seu sofá limpo, sem sair de casa</h1>
            <p>Limpeza de estofados em Natal. Escolha o dia e a gente vai até você.</p>
          </div>
          <Limpeza />
          <Datas />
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

      <section className="moldura antes" aria-labelledby="t-antes">
        <div className="antes-texto"><h2 id="t-antes">Puxe e compare</h2><p>Imagem ilustrativa. O resultado depende do tecido e da mancha.</p></div>
        <AntesDepois />
      </section>

      <section className="moldura caminho escuro" aria-labelledby="t-caminho">
        <div className="caminho-aba"><h2 id="t-caminho">Do pedido ao relatório</h2></div>
        <ol>
          <li className="grao petroleo"><h3>Você manda o pedido</h3><div className="recorte"><b>Sofá simples, 3 lugares</b><span>terça, entre 8h e 9h</span></div></li>
          <li className="grao oliva"><h3>A gente confere e confirma</h3><div className="recorte"><b>R$ 180</b><span>Pago só depois da limpeza</span></div></li>
          <li className="grao barro"><h3>A equipe vai até a sua casa</h3><div className="recorte passos"><b>A caminho</b><b>No local</b><b>Limpando</b></div></li>
          <li className="grao ardosia"><h3>O relatório fica guardado</h3><div className="recorte fotos"><img src="/pecas/sofa-sujo.webp" alt="" loading="lazy" width={1500} height={1000} /><img src="/pecas/sofa-limpo.webp" alt="" loading="lazy" width={1500} height={1000} /><span>Antes</span><span>Depois</span></div></li>
        </ol>
      </section>

      <Area />

      <section className="moldura quem" aria-labelledby="t-quem">
        <h2 id="t-quem">Escolha quem vai, ou deixe com a gente</h2>
        <div><h3>Você escolhe</h3><p>Veja quem atende perto da sua casa, com notas, agenda e trabalhos feitos.</p></div>
        <div><h3>A Eco Jato escolhe</h3><p>Diga só o melhor dia. A gente encontra quem está livre.</p></div>
      </section>

      <section className="moldura minha" aria-labelledby="t-minha">
        <div className="minha-texto"><h2 id="t-minha">Na próxima, é só tocar</h2><p>As peças da sua casa ficam guardadas com nome. Para limpar de novo, escolha a peça e o dia.</p><Link href="/casa" className="botao vazado">Abrir Minha casa</Link></div>
        <ul>
          {[['Sofá da sala', 'sofa-limpo'], ['Cama do quarto', 'colchao'], ['Poltrona da varanda', 'poltrona']].map(([nome, img]) => (
            <li key={nome}><img src={`/pecas/${img}.webp`} alt="" loading="lazy" width={900} height={900} /><b>{nome}</b></li>
          ))}
        </ul>
      </section>

      <section className="moldura duvidas" aria-labelledby="t-duvidas">
        <h2 id="t-duvidas">Antes de pedir</h2>
        <div>{perguntas.map(([p, r]) => <details key={p} name="duvida"><summary>{p}<Icone nome="mais" /></summary><p>{r}</p></details>)}</div>
      </section>

      <section className="moldura fim grao escuro" aria-labelledby="t-fim">
        <h2 id="t-fim">Qual dia fica bom para você?</h2>
        <Link href="/agendar" className="botao claro">Agendar visita</Link>
      </section>
      <Rodape />
    </>
  );
}
