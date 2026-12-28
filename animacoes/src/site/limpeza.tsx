import { Circle, Gradient, Img, Layout, Node, Rect, Line, blur, makeScene2D } from '@motion-canvas/2d';
import { all, createSignal, easeInOutSine, linear, useRandom, waitFor } from '@motion-canvas/core';
import limpo from '../../imagens/sofa-limpo.png';
import sujo from '../../imagens/sofa-sujo.png';

export const FUNDO = '#ECEBF0';
const L = 1440, A = 960, LIMPAR = 5, VOLTA = 4;

/**
 * Primeiro o vapor atravessa o sofá e leva a sujeira. Depois fica só a névoa, que dura
 * VOLTA segundos e termina onde começou: o site repete esse trecho sem salto.
 */
export default makeScene2D(function* (view) {
  view.fill(FUNDO);
  const frente = createSignal(-0.12); // 0 à esquerda do sofá, 1 à direita
  const nevoa = createSignal(0);
  const x = () => -L * 0.4 + frente() * L * 0.8;
  const limpando = () => Math.max(0, Math.min(1, frente() * 9, (1.06 - frente()) * 9));

  view.add(<Img src={limpo} width={L} height={A} />);
  // A imagem suja só existe do lado direito da linha do vapor.
  view.add(
    <Node cache>
      <Img src={sujo} width={L} height={A} />
      <Rect
        width={L * 3} height={A * 1.6} x={() => x()} skewX={-7} compositeOperation="destination-in"
        fill={new Gradient({ type: 'linear', from: [-110, 0], to: [70, 0], stops: [{ offset: 0, color: 'rgba(0,0,0,0)' }, { offset: 1, color: '#000' }] })}
      />
    </Node>,
  );

  // Cortina de vapor na linha da limpeza.
  const sorte = useRandom(11);
  const cortina = (<Node x={() => x() - 10} opacity={limpando} />) as Node;
  view.add(cortina);
  for (let i = 0; i < 46; i++) {
    const fase = sorte.nextFloat(0, 1), alto = sorte.nextFloat(-230, 210), abre = sorte.nextFloat(-90, 46), raio = sorte.nextFloat(46, 128), giro = sorte.nextFloat(1.6, 2.8);
    const t = () => (frente() * 5 * giro + fase) % 1;
    cortina.add(
      <Circle
        size={() => raio * (0.7 + (t() + 1) % 1 * 1.5)} x={() => abre - ((t() + 1) % 1) * 120} y={() => alto - ((t() + 1) % 1) * 150}
        opacity={() => Math.sin(((t() + 1) % 1) * Math.PI) * 0.34}
        fill={new Gradient({ type: 'radial', fromRadius: 0, toRadius: raio, stops: [{ offset: 0, color: 'rgba(255,255,255,1)' }, { offset: 0.5, color: 'rgba(255,255,255,.4)' }, { offset: 1, color: 'rgba(255,255,255,0)' }] })}
      />,
    );
  }

  // Fios de névoa, como seda. Tudo depende de nevoa() em voltas inteiras.
  const fios = (<Node filters={[blur(7)]} opacity={0.75} cache />) as Node;
  view.add(fios);
  for (let i = 0; i < 26; i++) {
    const base = -250 + i * 10 + sorte.nextFloat(-14, 14), f1 = sorte.nextFloat(0, 6.28), f2 = sorte.nextFloat(0, 6.28), amp = sorte.nextFloat(26, 76), forte = sorte.nextFloat(0.1, 0.46), grosso = sorte.nextFloat(2, 15);
    fios.add(
      <Line
        lineWidth={grosso} lineCap="round" radius={90}
        stroke={new Gradient({ type: 'linear', from: [-L / 2, 0], to: [L / 2, 0], stops: [{ offset: 0, color: 'rgba(255,255,255,0)' }, { offset: 0.2, color: `rgba(255,255,255,${forte})` }, { offset: 0.5, color: `rgba(255,255,255,${forte * 0.7})` }, { offset: 1, color: 'rgba(255,255,255,0)' }] })}
        points={() => Array.from({ length: 22 }, (_, k) => {
          const u = k / 21, a = nevoa() * Math.PI * 2;
          return [-L / 2 + u * L, base + u * 120 + Math.sin(u * 5.2 - a + f1 * 0.35) * amp + Math.sin(u * 9.1 - a + f2 * 0.3) * amp * 0.34] as [number, number];
        })}
      />,
    );
  }

  // Vapor subindo do tecido já limpo.
  for (let i = 0; i < 22; i++) {
    const fase = i / 22, lado = sorte.nextFloat(-440, 430), raio = sorte.nextFloat(60, 130), desvio = sorte.nextFloat(-50, 50);
    const t = () => (nevoa() + fase) % 1;
    const passou = () => Math.max(0, Math.min(1, (x() - lado) / 160));
    view.add(
      <Circle
        size={() => raio * (0.8 + t() * 1.3)} x={() => lado + desvio * t()} y={() => 30 - t() * 300}
        opacity={() => Math.sin(t() * Math.PI) * 0.26 * passou()}
        fill={new Gradient({ type: 'radial', fromRadius: 0, toRadius: raio * 0.9, stops: [{ offset: 0, color: 'rgba(255,255,255,.9)' }, { offset: 1, color: 'rgba(255,255,255,0)' }] })}
      />,
    );
  }

  // As bordas somem na cor da página.
  const borda = (from: [number, number], to: [number, number], w: number, h: number, px: number, py: number) => (
    <Rect width={w} height={h} x={px} y={py} fill={new Gradient({ type: 'linear', from, to, stops: [{ offset: 0, color: FUNDO }, { offset: 1, color: 'rgba(236,235,240,0)' }] })} />
  );
  view.add(<Layout>{[
    borda([-110, 0], [110, 0], 220, A, -L / 2 + 110, 0), borda([110, 0], [-110, 0], 220, A, L / 2 - 110, 0),
    borda([0, 90], [0, -90], L, 180, 0, A / 2 - 90), borda([0, -60], [0, 60], L, 120, 0, -A / 2 + 60),
  ]}</Layout>);

  // 0 a 5 s: limpeza. 5 a 9 s: névoa em volta completa.
  yield* all(frente(1.12, LIMPAR - 0.3, easeInOutSine), nevoa(LIMPAR / VOLTA, LIMPAR, linear), waitFor(LIMPAR));
  yield* nevoa(LIMPAR / VOLTA + 1, VOLTA, linear);
});
