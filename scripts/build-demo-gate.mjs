import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createDemoGate } from './demo-gate.mjs';

if (!process.argv[2]) throw new Error('Provide the site output directory.');
const gate = createDemoGate(process.env.DEMO_PASSWORD);
await writeFile(resolve(process.argv[2], 'demo-gate.json'), JSON.stringify(gate));
