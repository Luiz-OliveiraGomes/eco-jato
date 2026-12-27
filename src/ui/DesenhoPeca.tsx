import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import type { Peca } from '@/dominio/tipos';
import { useCores } from './tema';

type Props = { peca: Pick<Peca, 'tipo' | 'opcoes'> & { sinais?: Peca['sinais'] }; largura: number };

/** Desenhos próprios. Mudam com as escolhas: a pessoa vê a peça que está pedindo. */
export function DesenhoPeca({ peca, largura }: Props) {
  const c = useCores();
  const t = { stroke: c.traco, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  const a = c.estofado;
  const b = c.estofadoSombra;
  const { tipo, opcoes: o, sinais = [] } = peca;

  const pes = (x1: number, x2: number, y = 88) => (
    <>
      <Line x1={x1} x2={x1} y1={y} y2={y + 6} {...t} strokeWidth={5} />
      <Line x1={x2} x2={x2} y1={y} y2={y + 6} {...t} strokeWidth={5} />
    </>
  );

  const assento = () => {
    const n = tipo === 'poltrona' ? 1 : Number(o.lugares ?? 3);
    const total = tipo === 'poltrona' ? 78 : [0, 78, 104, 128, 142, 152][n];
    const x = (160 - total) / 2;
    const braco = 15;
    const dentro = total - braco * 2;
    const passo = dentro / n;
    const aberto = o.modelo === 'retratil' || o.modelo === 'reclinavel';
    const canto = o.modelo === 'canto';
    return (
      <G>
        {!aberto && pes(x + 10, x + total - 10)}
        <Rect x={x + 5} y={22} width={total - 10} height={52} rx={9} fill={b} {...t} />
        {Array.from({ length: n }, (_, i) => (
          <Rect key={`e${i}`} x={x + braco + i * passo + 1} y={27} width={passo - 2} height={33} rx={6} fill={a} {...t} />
        ))}
        {aberto && <Rect x={x + braco} y={68} width={dentro} height={26} rx={5} fill={b} {...t} />}
        <Rect x={x + braco - 2} y={66} width={dentro + 4} height={20} rx={3} fill={b} {...t} />
        {Array.from({ length: n }, (_, i) => (
          <Rect
            key={`a${i}`} x={x + braco + i * passo + 1} y={56} width={passo - 2}
            height={canto && i === 0 ? 37 : aberto ? 22 : 16} rx={5} fill={a} {...t}
          />
        ))}
        {aberto && Array.from({ length: n }, (_, i) => (
          <Rect key={`p${i}`} x={x + braco + i * passo + 1} y={80} width={passo - 2} height={14} rx={5} fill={a} {...t} />
        ))}
        <Rect x={x} y={44} width={braco} height={44} rx={7} fill={a} {...t} />
        <Rect x={x + total - braco} y={44} width={braco} height={44} rx={7} fill={a} {...t} />
      </G>
    );
  };

  const colchao = () => {
    const w = { solteiro: 92, casal: 118, queen: 132, king: 146 }[o.tamanho ?? 'casal'] ?? 118;
    const x = (160 - w) / 2;
    return (
      <G>
        <Path d={`M${x + 14} 34H${x + w - 14}L${x + w} 66H${x}Z`} fill={a} {...t} />
        <Rect x={x} y={64} width={w} height={22} rx={7} fill={b} {...t} />
        <Line x1={x + 8} x2={x + w - 8} y1={75} y2={75} {...t} strokeWidth={2} strokeDasharray="5 5" />
        <Path d={`M${x + 22} 45H${x + w - 22}M${x + 16} 55H${x + w - 16}`} {...t} strokeWidth={2} strokeDasharray="5 5" fill="none" />
        {o.lados === '2' && <Path d={`M${x + w / 2 - 12} 24a14 9 0 0 1 24 0m0 0l1-8m-1 8l-8-1`} fill="none" {...t} strokeWidth={2.5} />}
      </G>
    );
  };

  const desenhos = {
    sofa: assento,
    poltrona: assento,
    colchao,
    tapete: () => {
      const f = { pequeno: 0.72, medio: 0.88, grande: 1 }[o.tamanho ?? 'medio'] ?? 0.88;
      return (
        <G transform={`translate(${80 - 80 * f} ${58 - 58 * f}) scale(${f})`}>
          <Path d="M34 32H126L150 84H10Z" fill={a} {...t} />
          <Path d="M43 41H117L133 75H27Z" fill={b} {...t} strokeWidth={2} />
          <Path d="M80 48l15 10-15 10-15-10z" fill={a} {...t} strokeWidth={2} />
          <Path d="M20 84v7M40 84v7M60 84v7M80 84v7M100 84v7M120 84v7M140 84v7" {...t} strokeWidth={2.5} />
        </G>
      );
    },
    banco: () => {
      const um = (x: number) => (
        <G key={x}>
          <Path d={`M${x + 15} 24v8M${x + 27} 24v8`} {...t} />
          <Rect x={x + 9} y={10} width={24} height={16} rx={6} fill={a} {...t} />
          <Path d={`M${x + 10} 32H${x + 32}Q${x + 38} 32 ${x + 39} 42L${x + 41} 66H${x + 1}L${x + 3} 42Q${x + 4} 32 ${x + 10} 32Z`} fill={b} {...t} />
          <Path d={`M${x + 13} 40H${x + 29}L${x + 31} 64H${x + 11}Z`} fill={a} {...t} strokeWidth={2} />
          <Rect x={x - 2} y={64} width={46} height={20} rx={8} fill={a} {...t} />
        </G>
      );
      const xs = o.parte === 'todos' ? [10, 59, 108] : [31, 87];
      return <G>{xs.map(um)}<Line x1={xs[0]} x2={xs[xs.length - 1] + 42} y1={91} y2={91} {...t} /></G>;
    },
    cadeirinha: () => (
      <G>
        {o.modelo === 'carrinho' && <G><Circle cx={60} cy={88} r={7} fill={c.etiqueta} {...t} /><Circle cx={102} cy={88} r={7} fill={c.etiqueta} {...t} /><Path d="M112 30l16-8" {...t} /></G>}
        <Path d="M52 30Q52 12 80 12T108 30L114 66Q114 82 98 82H62Q46 82 46 66Z" fill={b} {...t} />
        <Path d="M62 34Q62 22 80 22T98 34L102 62Q80 72 58 62Z" fill={a} {...t} strokeWidth={2} />
        <Path d="M70 26L76 50M90 26L84 50M80 52v14" {...t} fill="none" />
        <Rect x={74} y={47} width={12} height={9} rx={3} fill={c.traco} />
      </G>
    ),
    outro: () => (
      <G>
        <Path d="M34 52Q34 32 80 32T126 52V74Q126 90 80 90T34 74Z" fill={b} {...t} />
        <Ellipse cx={80} cy={50} rx={46} ry={17} fill={a} {...t} />
        <Path d="M80 42v16M71 50h18" {...t} />
        <Path d="M56 66v19M80 68v21M104 66v19" {...t} strokeWidth={2} strokeDasharray="4 5" />
      </G>
    ),
  };

  return (
    <Svg width={largura} height={largura * 0.625} viewBox="0 0 160 100" accessible={false}>
      {desenhos[tipo]()}
      {sinais.includes('mancha') && (
        <Path d="M70 58q5-8 13-4 9-3 8 5 3 7-6 7-9 4-13-1-7-2-2-7z" fill={c.mancha} opacity={0.85} />
      )}
      {sinais.includes('dano') && <Path d="M98 38l5 6-6 4 6 6" fill="none" stroke={c.erro} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  );
}
