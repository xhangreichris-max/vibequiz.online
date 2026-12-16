// put-secrets.mjs: copy the Worker's 4 secrets from the repo-root .env into Cloudflare (wrangler secret put).
// Each value goes to wrangler through stdin only: never printed, never in a command line or a file.
//   node worker/put-secrets.mjs            (after `npx wrangler login` and `npx wrangler deploy`)
// Reads NAME=value and NAME: value lines.
//
// The project .env holds TEST keys only. The live Razorpay keys are set by hand with `npx wrangler secret put` and
// are never in the repo folder, so running this script would push the TEST keys over the live ones. It therefore
// refuses to run without:  node worker/put-secrets.mjs --i-know-this-pushes-test-keys

import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.argv.includes('--i-know-this-pushes-test-keys')) {
  console.error('Refusing to run: this pushes the TEST keys from .env over the Worker\'s secrets, which replaces the live\n' +
    'Razorpay keys. To set live keys, use `npx wrangler secret put RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` by hand.\n' +
    'If you really want the test keys on the Worker: node worker/put-secrets.mjs --i-know-this-pushes-test-keys');
  process.exit(2);
}

const here = dirname(fileURLToPath(import.meta.url));
const NAMES = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'TOKEN_SECRET', 'RAZORPAY_WEBHOOK_SECRET'];
const env = {};
for (const line of readFileSync(join(here, '..', '.env'), 'utf8').split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*[=:]\s*(.*?)\s*$/.exec(line);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const missing = NAMES.filter(n => !env[n]);
if (missing.length) { console.error('missing in .env: ' + missing.join(', ')); process.exit(1); }

function put(name, value) {
  return new Promise(resolve => {
    const p = spawn('npx', ['wrangler', 'secret', 'put', name], { cwd: here, shell: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
    p.stdin.end(value + '\n');
    p.on('close', code => {
      // wrangler's own messages only (it never echoes the value); strip it anyway, just in case
      console.log(`${code === 0 ? 'OK  ' : 'FAIL'} ${name}${code === 0 ? '' : '\n' + out.split(value).join('[hidden]').trim().split('\n').slice(-4).join('\n')}`);
      resolve(code === 0);
    });
  });
}

let ok = true;
for (const n of NAMES) ok = (await put(n, env[n])) && ok;
process.exit(ok ? 0 : 1);
