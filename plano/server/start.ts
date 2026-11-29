import { fileURLToPath } from 'node:url';
import { createApp } from './index.mjs';
import { createProjectServer } from './projects.ts';

function loadCredentials(raw: string | undefined): Map<string, string> {
  const value: unknown = JSON.parse(raw ?? '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('FORMA_LOCAL_TOKENS must be an object');
  }
  const credentials = new Map<string, string>();
  for (const [owner, token] of Object.entries(value)) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(owner) ||
        typeof token !== 'string' || !/^[A-Za-z0-9_-]{32,}$/.test(token) ||
        credentials.has(token)) {
      throw new Error('Configure each local owner with a distinct random token');
    }
    credentials.set(token, owner);
  }
  if (!credentials.size) throw new Error('Set FORMA_LOCAL_TOKENS before starting the server');
  return credentials;
}

let credentials: Map<string, string>;
try {
  credentials = loadCredentials(process.env.FORMA_LOCAL_TOKENS);
} catch {
  console.error('Set FORMA_LOCAL_TOKENS to a JSON object assigning each owner a distinct random token (32 or more letters, digits, underscores or hyphens).');
  process.exit(1);
}
const port = Number(process.env.FORMA_PORT ?? 8787);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid FORMA_PORT');
const filename = process.env.FORMA_DB_PATH ?? fileURLToPath(new URL('./projects.sqlite', import.meta.url));
const app = createApp();
const server = createProjectServer(filename, credentials, (request, response) => {
  app.emit('request', request, response);
});
server.listen(port, '127.0.0.1', () => console.log('Forma API listening on http://127.0.0.1:' + port));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close());
}
