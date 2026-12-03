import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawn, spawnSync } from 'node:child_process';
import { pbkdf2Sync } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('demo gate build requires configuration and writes a non-plaintext verifier', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'hpefs-gate-test-'));
  const file = join(directory, 'demo-gate.json');
  try {
    const env = { ...process.env };
    delete env.DEMO_PASSWORD;
    const missing = spawnSync(process.execPath, ['scripts/build-demo-gate.mjs', directory], { env, encoding: 'utf8' });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /DEMO_PASSWORD must be configured/);

    const password = 'build-test-fixture';
    const result = spawnSync(process.execPath, ['scripts/build-demo-gate.mjs', directory], {
      env: { ...env, DEMO_PASSWORD: password }, encoding: 'utf8',
    });

    assert.equal(result.status, 0, result.stderr);
    const contents = await readFile(file, 'utf8');
    const config = JSON.parse(contents);
    assert.equal(contents.includes(password), false);
    assert.equal(
      pbkdf2Sync(password, Buffer.from(config.salt, 'base64'), config.iterations, 32, 'sha256').toString('base64'),
      config.verifier,
    );
  } finally {
    await unlink(file).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    await rmdir(directory);
  }
});

test('local settings bypass the gate unless a local password is configured', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'hpefs-local-gate-'));
  const scripts = join(directory, 'scripts');
  const settings = join(directory, '.local-prototype.json');
  await mkdir(scripts);
  await copyFile('scripts/serve.mjs', join(scripts, 'serve.mjs'));
  await copyFile('scripts/demo-gate.mjs', join(scripts, 'demo-gate.mjs'));
  await writeFile(settings, JSON.stringify({ skipPassword: true }));
  try {
    for (const password of [undefined, 'local-test-fixture']) {
      const env = { ...process.env, PORT: '0' };
      if (password) env.DEMO_PASSWORD = password;
      else delete env.DEMO_PASSWORD;
      const server = spawn(process.execPath, [join(scripts, 'serve.mjs')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
      try {
        const url = await new Promise((resolve, reject) => {
          server.once('error', reject);
          server.once('exit', code => reject(new Error(`Server exited before starting: ${code}`)));
          server.stdout.once('data', data => {
            const match = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
            if (match) resolve(match[0]);
            else reject(new Error('Server did not report its URL'));
          });
        });
        const response = await fetch(`${url}/demo-gate.json`);
        assert.equal(response.status, 200);
        const config = await response.json();
        if (password) {
          assert.equal(config.localBypass, undefined);
          assert.equal(pbkdf2Sync(password, Buffer.from(config.salt, 'base64'), config.iterations, 32, 'sha256').toString('base64'), config.verifier);
        } else {
          assert.deepEqual(config, { localBypass: true });
        }
      } finally {
        if (server.pid && server.exitCode === null && server.signalCode === null) {
          const stopped = new Promise(resolve => server.once('exit', resolve));
          server.kill();
          await stopped;
        }
      }
    }
  } finally {
    await unlink(settings);
    await unlink(join(scripts, 'serve.mjs'));
    await unlink(join(scripts, 'demo-gate.mjs'));
    await rmdir(scripts);
    await rmdir(directory);
  }
});
