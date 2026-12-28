// Dibuja las láminas del plano en ../imagenes. Uso: node docs/art/restos/planos/lamina.mjs [planta general restos cubil]
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../../../', import.meta.url)), types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = createServer(async (q, r) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!file.startsWith(resolve(root) + sep)) { r.writeHead(403).end(); return; }
  try { const b = await readFile(file); r.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome', args: ['--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
try {
  for (const v of process.argv.length > 2 ? process.argv.slice(2) : ['planta', 'general', 'restos', 'cubil']) {
    const page = await browser.newPage({ viewport: v === 'planta' ? { width: 1750, height: 1630 } : { width: 1920, height: 1200 } });
    page.on('pageerror', (e) => console.error(v, e.message)); page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load')) console.error(v, m.text().slice(0, 600)); });
    page.on('response', (q) => { if (q.status() >= 400 && !q.url().endsWith('/favicon.ico')) console.error(v, q.status(), q.url()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/docs/art/restos/planos/lamina.html?v=${v}`);
    await page.waitForFunction(() => window.done, null, { timeout: 90000 });
    await page.screenshot({ path: fileURLToPath(new URL(`../imagenes/${v}.jpg`, import.meta.url)), quality: 90 });
    console.log(v, await page.evaluate(() => JSON.stringify(window.done))); await page.close();
  }
} finally { await browser.close(); server.close(); }
