import { spawn } from 'node:child_process';
import { connect } from 'node:net';

/** Liga o site (3100) e o servidor (8788) juntos. Se o servidor já estiver ligado, usa o que está lá. */
const raiz = `${import.meta.dirname}/..`;
const ocupada = (porta) => new Promise((ok) => { const s = connect(porta, '127.0.0.1').on('connect', () => { s.destroy(); ok(true); }).on('error', () => ok(false)); });
const filhos = [spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--port', '3100'], { cwd: raiz, stdio: 'inherit' })];
if (!(await ocupada(8788))) filhos.push(spawn('npm run servidor', { cwd: raiz, stdio: ['ignore', 'inherit', 'inherit'], shell: true }));
const parar = () => { filhos.forEach((f) => f.kill()); process.exit(); };
process.on('SIGINT', parar).on('SIGTERM', parar);
filhos[0].on('exit', parar);
