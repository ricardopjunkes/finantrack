import { mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const r = await fetch(
  'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  { signal: AbortSignal.timeout(30000) },
);
if (!r.ok) throw new Error('W3C PDF unavailable');
const bytes = Buffer.from(await r.arrayBuffer());
if (bytes.length > 1000000 || bytes.subarray(0, 5).toString() !== '%PDF-')
  throw new Error('Invalid PDF');
await mkdir('.local-postgres/verification', { recursive: true });
await writeFile('.local-postgres/verification/w3c-dummy.pdf', bytes);
const result = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', 'run', 'tests/ai.database.test.ts'],
  {
    env: { ...process.env, RUN_OLLAMA_REAL: 'true', VERIFY_PUBLIC_PDF: 'true' },
    stdio: 'inherit',
    windowsHide: true,
  },
);
process.exitCode = result.status ?? 1;
