import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Só para os testes: o Node não conhece os atalhos `@/` nem importação sem `.ts`. */
const app = pathToFileURL(`${import.meta.dirname}/../../app/src/`);
registerHooks({
  resolve(nome, contexto, seguir) {
    if (!nome.startsWith('@/') && !nome.startsWith('.')) return seguir(nome, contexto);
    const u = nome.startsWith('@/') ? new URL(nome.slice(2), app) : new URL(nome, contexto.parentURL);
    return seguir(!existsSync(fileURLToPath(u)) && existsSync(`${fileURLToPath(u)}.ts`) ? `${u.href}.ts` : u.href, contexto);
  },
});
