import { createServer, type IncomingMessage, type ServerResponse, type RequestListener } from 'node:http';
import { DatabaseSync } from 'node:sqlite';

class RequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function respond(res: ServerResponse, status: number, body: object) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readSave(req: IncomingMessage) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415, 'unsupported_media_type');
  }
  const chunks: Buffer[] = [];
  let bytes = 0;
  // Keep the HTTP stream open long enough to return 413.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 50 * 1024 * 1024) {
      req.resume();
      throw new RequestError(413, 'document_too_large');
    }
    chunks.push(chunk);
  }
  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'invalid_json');
  }
  const { baseRevision, document } = value ?? {};
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 0 ||
      baseRevision >= Number.MAX_SAFE_INTEGER ||
      !document || typeof document !== 'object' || Array.isArray(document)) {
    throw new RequestError(400, 'invalid_project');
  }
  return { baseRevision: baseRevision as number, document };
}

export function createProjectServer(
  filename: string,
  credentials: ReadonlyMap<string, string>,
  application?: RequestListener,
) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS projects (
      owner TEXT NOT NULL,
      id TEXT NOT NULL,
      revision INTEGER NOT NULL CHECK (revision > 0),
      document TEXT NOT NULL,
      PRIMARY KEY (owner, id)
    ) STRICT;
  `);
  const select = db.prepare('SELECT revision, document FROM projects WHERE owner = ? AND id = ?');
  const insert = db.prepare(`
    INSERT INTO projects (owner, id, revision, document) VALUES (?, ?, 1, ?)
    ON CONFLICT (owner, id) DO NOTHING
  `);
  const update = db.prepare(`
    UPDATE projects SET document = ?, revision = revision + 1
    WHERE owner = ? AND id = ? AND revision = ?
  `);

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const route = /^\/api\/projects\/([A-Za-z0-9_-]{1,128})$/.exec(req.url ?? '');
    if (!route) throw new RequestError(404, 'not_found');
    const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const owner = token && credentials.get(token);
    if (!owner) throw new RequestError(401, 'unauthorized');
    const id = route[1];

    if (req.method === 'GET') {
      const row = select.get(owner, id);
      if (!row) throw new RequestError(404, 'not_found');
      respond(res, 200, { id, revision: row.revision, document: JSON.parse(String(row.document)) });
      return;
    }
    if (req.method !== 'PUT') {
      res.setHeader('Allow', 'GET, PUT');
      throw new RequestError(405, 'method_not_allowed');
    }
    const { baseRevision, document } = await readSave(req);
    const data = JSON.stringify(document);
    const result = baseRevision === 0
      ? insert.run(owner, id, data)
      : update.run(data, owner, id, baseRevision);
    if (!result.changes) {
      const row = select.get(owner, id);
      if (!row) throw new RequestError(404, 'not_found');
      respond(res, 409, { error: 'revision_conflict', revision: row.revision });
      return;
    }
    respond(res, baseRevision === 0 ? 201 : 200, { id, revision: baseRevision + 1, document });
  }

  const server = createServer((req, res) => {
    const path = req.url?.split('?')[0];
    if (application && path !== '/api/projects' && !path?.startsWith('/api/projects/')) {
      application(req, res);
      return;
    }
    handle(req, res).catch((error: unknown) => {
      if (error instanceof RequestError) {
        if (error.status === 401) res.setHeader('WWW-Authenticate', 'Bearer');
        respond(res, error.status, { error: error.message });
      } else if (!res.destroyed) {
        respond(res, 500, { error: 'internal_error' });
      }
    });
  });
  server.once('close', () => db.close());
  return server;
}
