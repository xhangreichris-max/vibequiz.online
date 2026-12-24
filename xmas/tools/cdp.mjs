// cdp.mjs: tiny Chrome DevTools Protocol driver (Node 22 built-in WebSocket, no npm packages).
// Used by seo_shots.mjs and render_wish_images.mjs. Chrome: $CHROME or the newest Playwright Chromium.

import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir, tmpdir } from 'node:os';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const root = join(homedir(), 'AppData', 'Local', 'ms-playwright');
  const dirs = existsSync(root) ? readdirSync(root).filter(d => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const d of dirs) { const p = join(root, d, 'chrome-win64', 'chrome.exe'); if (existsSync(p)) return p; }
  throw new Error('no Chromium found; set CHROME');
}

/** → { send(method, params), on(fn), off(fn), close() } */
// every test browser: the ad host resolves to this machine, so no automation can ever load a real ad (never test ad fill)
const NO_ADS = '--host-resolver-rules=MAP bauval.org 127.0.0.1,MAP www.bauval.org 127.0.0.1';
export async function launch(port = 9333) {
  const chrome = spawn(findChrome(), [`--remote-debugging-port=${port}`, '--headless=new', '--no-first-run', '--hide-scrollbars',
    '--mute-audio', `--user-data-dir=${join(tmpdir(), 'cdp-' + Date.now())}`,
    ...(process.env.CHROME_ARGS || '').split(/\s+(?=--)/).map(s => s.trim()).filter(Boolean).filter(a => !a.startsWith('--host-resolver-rules')), NO_ADS, 'about:blank'], { stdio: 'ignore' });
  let page = null;
  for (let i = 0; i < 50 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch (e) { /* starting */ }
    if (!page) await sleep(200);
  }
  if (!page) { chrome.kill(); throw new Error('chrome did not start'); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map(), listeners = new Set();
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    else if (m.method) listeners.forEach(fn => fn(m));
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  return {
    send, on: fn => listeners.add(fn), off: fn => listeners.delete(fn),
    async goto(url) {
      const loaded = new Promise(r => { const f = m => { if (m.method === 'Page.loadEventFired') { listeners.delete(f); r(); } }; listeners.add(f); });
      await send('Page.navigate', { url }); await loaded;
    },
    async eval(expression) { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result.value; },
    close() {
      ws.close();
      // Windows: kill the whole tree (renderer / GPU / audio children outlive the main process otherwise)
      if (process.platform === 'win32') { try { spawnSync('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { chrome.kill(); } }
      else chrome.kill();
    },
  };
}
