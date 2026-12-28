import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { lerMedida } from '@/dominio/catalogo';
import type { Peca } from '@/dominio/tipos';
import { useCorDaPeca, useCores } from './tema';

type Props = { peca: Pick<Peca, 'tipo' | 'opcoes'> & { sinais?: Peca['sinais'] }; largura: number };

/** Desenhos próprios. Mudam com as escolhas: a pessoa vê a peça que está pedindo. */
export function DesenhoPeca({ peca, largura }: Props) {
  const c = useCores();
  const t = { stroke: c.traco, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  const { tipo, opcoes: o, sinais = [] } = peca;
  const { a, b } = useCorDaPeca()(tipo);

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
    const aberto = ['retratil', 'reclinavel', 'amamentacao'].includes(o.modelo);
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
        {o.cabeceira === 'sim' && <Rect x={x + 10} y={12} width={w - 20} height={24} rx={6} fill={b} {...t} />}
      </G>
    );
  };

  const desenhos = {
    sofa: assento,
    poltrona: assento,
    colchao,
    tapete: () => {
      const m2 = ((lerMedida(o.largura ?? '') ?? 150) * (lerMedida(o.comprimento ?? '') ?? 200)) / 10_000;
      const f = m2 <= 2 ? 0.72 : m2 <= 5 ? 0.88 : 1;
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
      const xs = o.veiculo === '5' ? [31, 87] : [10, 59, 108];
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
    cadeira: () => (
      <G>
        <Path d="M56 60L52 95M104 60L108 95M62 60V88M98 60V88" {...t} strokeWidth={5} fill="none" />
        <Path d="M56 12Q80 6 104 12L101 54H59Z" fill={a} {...t} />
        <Path d="M66 20V46M80 18V46M94 20V46" {...t} strokeWidth={2} strokeDasharray="4 5" />
        <Rect x={48} y={52} width={64} height={14} rx={6} fill={b} {...t} />
      </G>
    ),
    puff: () => {
      const f = { pequeno: 0.72, medio: 0.86, grande: 1 }[o.tamanho ?? 'medio'] ?? 0.86;
      return (
        <G transform={`translate(${80 - 80 * f} ${90 - 90 * f}) scale(${f})`}>
          <Path d="M36 44V74Q36 90 80 90T124 74V44" fill={b} {...t} />
          <Ellipse cx={80} cy={42} rx={44} ry={17} fill={a} {...t} />
          <Path d="M58 60V84M80 63V88M102 60V84" {...t} strokeWidth={2} strokeDasharray="4 5" />
        </G>
      );
    },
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
    <Svg width={largura} height={largura * 0.625} viewBox="0 0 160 100">
      {desenhos[tipo]()}
      {sinais.some((s) => s !== 'dano') && (
        <Path d="M70 58q5-8 13-4 9-3 8 5 3 7-6 7-9 4-13-1-7-2-2-7z" fill={c.mancha} opacity={0.85} />
      )}
      {sinais.includes('dano') && <Path d="M98 38l5 6-6 4 6 6" fill="none" stroke={c.erro} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  );
}
