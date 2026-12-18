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

// ASHES_PORT lets a second worktree run its own stack (4300 → server 2667); the client applies the same offset.
const client = Number(process.env.ASHES_PORT || 4200);
const server = String(client - 1633);
run('servidor', 'pnpm', ['--filter', '@aoth/game-server', 'dev'], { AOTH_DEBUG: '1', PORT: server });
run('cliente', 'pnpm', ['--filter', '@aoth/web', 'exec', 'ng', 'serve', '--host', '0.0.0.0', '--port', String(client)]);
console.log(`[dev] Cliente: http://localhost:${client} · Servidor: ws://localhost:${server}`);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { for (const p of procs) p.kill(); process.exit(0); });
