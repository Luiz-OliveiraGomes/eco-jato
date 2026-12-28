import { writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import plugin from '@motion-canvas/vite-plugin';
import ffmpegPlugin from '@motion-canvas/ffmpeg';

// Os pacotes chegam em CommonJS; dentro do Vite a função fica em `default`.
const certo = <T,>(p: T): T => (p as { default?: T }).default ?? p;
/** Recebe do navegador as imagens do sofá. Só nomes simples, só na pasta imagens. */
const guardar = {
  name: 'guardar',
  configureServer(s: { middlewares: { use(rota: string, f: (req: any, res: any) => void): void } }) {
    s.middlewares.use('/guardar', (req, res) => {
      const nome = new URL(req.url, 'http://x').searchParams.get('nome') ?? '';
      if (req.method !== 'POST' || !/^[a-z-]+$/.test(nome)) return res.writeHead(400).end();
      const partes: Buffer[] = [];
      req.on('data', (p: Buffer) => partes.push(p)).on('end', () => { writeFileSync(`imagens/${nome}.png`, Buffer.concat(partes)); res.end('ok'); });
    });
  },
};
export default defineConfig({ plugins: [certo(plugin)({ project: ['./src/project.ts', './src/site.ts'] }), certo(ffmpegPlugin)(), guardar], server: { host: '127.0.0.1' } });
