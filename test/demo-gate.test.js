import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { pbkdf2Sync } from 'node:crypto';
import { mkdtemp, readFile, rmdir, unlink } from 'node:fs/promises';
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
