import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import express from 'express';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SERVER_PORT, ROOM_NAME } from '@aoth/game-core';
import { CryptRoom } from './crypt-room';

const port = Number(process.env.PORT ?? DEFAULT_SERVER_PORT);
const here = dirname(fileURLToPath(import.meta.url));
const webDist = resolve(here, '../../web/dist/browser');

export function createServer() {
  const server = new Server({
    transport: new WebSocketTransport({ pingInterval: 3000, pingMaxRetries: 3 }),
    express: (app) => {
      app.get('/health', (_req, res) => { res.json({ ok: true, game: 'Ashes of the Hollow' }); });
      // production: serve the built web client from the same origin
      if (existsSync(webDist)) {
        app.use(express.static(webDist));
        app.get('/{*splat}', (_req, res) => res.sendFile(resolve(webDist, 'index.html')));
      }
    },
  });
  server.define(ROOM_NAME, CryptRoom);
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // REGLAMENTO §20.7: online campaigns of the retired level system are not migrated; their file is left untouched
  const oldDb = process.env.AOTH_DB ?? resolve(here, '../data/aoth.sqlite');
  const server = createServer();
  await server.listen(port, '0.0.0.0');
  let interfaces: ReturnType<typeof networkInterfaces> = {};
  try { interfaces = networkInterfaces(); } catch { console.warn('[aoth] No se pueden listar las interfaces LAN.'); }
  const lan = Object.values(interfaces).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i!.address);
  console.log(`[aoth] servidor de juego en ws://localhost:${port} (LAN: ${lan.map((a) => `${a}:${port}`).join(', ') || 'n/d'})`);
  if (existsSync(oldDb)) console.warn(`[aoth] ${oldDb} guarda campañas del sistema de niveles retirado: ya no se cargan.`);
  console.log(`[aoth] depuración ${process.env.AOTH_DEBUG === '1' ? 'ACTIVADA' : 'desactivada'}${existsSync(webDist) ? ` · sirviendo cliente desde ${webDist}` : ''}`);
}
