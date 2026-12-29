import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Publica a versão de teste em https://eco-jato-teste.pages.dev, com banco próprio.
 * Monta tudo em uma pasta à parte: a configuração do teste nunca entra no projeto do site de verdade.
 */
const site = join(import.meta.dirname, '..'), raiz = join(site, '..');
const rodar = (comando, cwd) => { if (spawnSync(comando, { cwd, stdio: 'inherit', shell: true }).status) throw new Error(`Parou em: ${comando}`); };

if (!process.argv.includes('--sem-montar')) rodar('npm run build', site);
const pasta = mkdtempSync(join(tmpdir(), 'eco-jato-teste-'));
try {
  for (const p of ['functions', 'servidor', 'out', 'tsconfig.json']) cpSync(join(site, p), join(pasta, 'site', p), { recursive: true });
  cpSync(join(raiz, 'app/src'), join(pasta, 'app/src'), { recursive: true });
  cpSync(join(raiz, 'app/tsconfig.json'), join(pasta, 'app/tsconfig.json'));
  // O teste não pode aparecer no Google.
  appendFileSync(join(pasta, 'site/out/_headers'), '\n  X-Robots-Tag: noindex, nofollow\n');
  writeFileSync(join(pasta, 'site/wrangler.toml'), `name = "eco-jato-teste"
pages_build_output_dir = "out"
compatibility_date = "2026-12-01"

[[d1_databases]]
binding = "BANCO"
database_name = "eco-jato-teste"
database_id = "e4e23d88-45f6-467e-a6f4-c909b0566891"
`);
  rodar('npx -y wrangler pages deploy --project-name eco-jato-teste --branch master --commit-dirty=true', join(pasta, 'site'));
} finally { rmSync(pasta, { recursive: true, force: true }); }
