import 'dotenv/config';
import { spawnSync } from 'node:child_process';
if (!process.env.GEMINI_API_KEY)
  throw new Error('Configure GEMINI_API_KEY somente no backend/.env.');
// Only the documented free-tier models are exercised; no billing/fallback configuration.
const model = process.env.GEMINI_CHAT_MODEL || 'gemini-3.1-flash-lite';
const embedding = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
if (model !== 'gemini-3.1-flash-lite' || embedding !== 'gemini-embedding-001')
  throw new Error('Este verificador exige os modelos gratuitos documentados.');
const result = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', 'run', 'tests/ai.database.test.ts'],
  {
    env: {
      ...process.env,
      RUN_OLLAMA_REAL: 'false',
      RUN_GEMINI_REAL: 'true',
      AI_ENABLED: 'true',
      AI_ALLOW_REMOTE: 'true',
      GEMINI_CHAT_MODEL: model,
      GEMINI_EMBEDDING_MODEL: embedding,
    },
    stdio: 'inherit',
    windowsHide: true,
  },
);
process.exitCode = result.status ?? 1;
