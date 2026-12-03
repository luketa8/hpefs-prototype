import { pbkdf2Sync, randomBytes } from 'node:crypto';

export function createDemoGate(password) {
  if (!password) throw new Error('DEMO_PASSWORD must be configured.');
  const salt = randomBytes(16);
  const iterations = 210000;
  const verifier = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
  return {
    salt: salt.toString('base64'),
    iterations,
    verifier: verifier.toString('base64'),
  };
}
