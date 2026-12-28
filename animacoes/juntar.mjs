// Junta os quadros do Motion Canvas em WebP animado e guarda o quadro final para quem reduz movimento.
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const origem = 'output/project';
const destino = '../app/assets/animacoes';
mkdirSync(destino, { recursive: true });
for (const cena of readdirSync(origem)) {
  const pasta = join(origem, cena);
  if (!statSync(pasta).isDirectory()) continue;
  const quadros = readdirSync(pasta).filter((f) => f.endsWith('.png')).sort().map((f) => join(pasta, f));
  const saida = join(destino, `${cena}.webp`);
  await sharp(quadros, { join: { animated: true } })
    .webp({ quality: 88, alphaQuality: 95, effort: 5, loop: cena.startsWith('enviado') ? 1 : 0, delay: quadros.map(() => 33) })
    .toFile(saida);
  // A dica do SOS fica clara parada no quadro em que o pano pressiona.
  const parado = cena.startsWith('enviado') ? quadros.at(-1) : quadros[Math.min(quadros.length - 1, cena.startsWith('pressionar') ? 22 : 18)];
  await sharp(parado).webp({ quality: 92 }).toFile(join(destino, `${cena}-parado.webp`));
  console.log(cena, quadros.length, 'quadros', Math.round(statSync(saida).size / 1024), 'KB');
}
