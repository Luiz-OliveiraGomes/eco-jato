// Leva as peças em 3D para o site: some com o corte da sombra nas bordas e grava em WebP.
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

const destino = '../site/public/pecas';
mkdirSync(destino, { recursive: true });
for (const [nome, largura] of [['colchao', 900], ['poltrona', 900], ['tapete', 900], ['banco', 900], ['cadeirinha', 900], ['cadeira', 900], ['puff', 900], ['poltrona-marca', 1000], ['sofa-limpo', 1500], ['sofa-sujo', 1500]]) {
  const { data, info } = await sharp(`imagens/${nome}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: l, height: a } = info, borda = l * 0.13;
  for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) {
    const d = Math.min(x, y, l - 1 - x, a - 1 - y) / borda;
    if (d < 1) data[(y * l + x) * 4 + 3] *= d * d * (3 - 2 * d);
  }
  const saida = `${destino}/${nome}.webp`;
  await sharp(data, { raw: { width: l, height: a, channels: 4 } }).resize(largura).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toFile(saida);
  console.log(nome, Math.round(statSync(saida).size / 1024), 'KB');
}
