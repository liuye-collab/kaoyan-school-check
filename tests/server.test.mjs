import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('local preview serves modules, protects Git files and survives missing directory indexes', { timeout: 10000 }, async t => {
  const child = spawn(process.execPath, ['scripts/serve.mjs'], {
    cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => { if (child.exitCode === null) { const exited = once(child, 'exit'); child.kill(); await exited; } });
  const [data] = await once(child.stdout, 'data');
  const url = /http:\/\/127\.0\.0\.1:\d+/.exec(String(data))?.[0];
  assert.ok(url, 'server announces a reachable random port');
  const home = await fetch(url);
  assert.equal(home.status, 200); assert.match(await home.text(), /择校有据/);
  const js = await fetch(`${url}/lib/core.js`);
  assert.match(js.headers.get('content-type'), /javascript/);
  assert.equal((await fetch(`${url}/.git/config`)).status, 403);
  assert.equal((await fetch(`${url}/docs/`)).status, 404);
  assert.equal((await fetch(url)).status, 200, 'missing directory index must not crash the server');
});
