// Development: authoritative game server (debug commands enabled) + Angular dev server.
import { spawn } from 'node:child_process';

const procs = [];
function run(name, cmd, args, env = {}) {
  const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'], shell: process.platform === 'win32', env: { ...process.env, NG_CLI_ANALYTICS: 'false', ...env } });
  p.on('exit', (code) => {
    console.log(`[dev] ${name} terminó (${code ?? 'señal'}); cerrando el resto.`);
    for (const q of procs) if (q !== p) q.kill();
    process.exit(code ?? 0);
  });
  procs.push(p);
}

run('servidor', 'pnpm', ['--filter', '@aoth/game-server', 'dev'], { AOTH_DEBUG: '1', PORT: '2567' });
run('cliente', 'pnpm', ['--filter', '@aoth/web', 'dev'], { PORT: '4200' });
console.log('[dev] Cliente: http://localhost:4200 · Servidor: ws://localhost:2567');
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { for (const p of procs) p.kill(); process.exit(0); });
