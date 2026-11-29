import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createProjectServer } from './projects.ts';

test('project round-trip, owner isolation, revision races and restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'forma-projects-'));
  const db = join(dir, 'projects.sqlite');
  const credentials = new Map([['alice-token', 'alice'], ['bob-token', 'bob']]);
  const document = { w: 400, d: 500, items: [], pins: [], purpose: 'Кабинет' };
  let server = createProjectServer(db, credentials);
  const start = async () => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    assert(address && typeof address !== 'string');
    return 'http://127.0.0.1:' + address.port + '/api/projects/room';
  };
  const stop = async () => {
    server.close();
    await once(server, 'close');
  };
  try {
    let url = await start();
    const request = (token?: string, revision?: number, payload = document) =>
      fetch(url, {
        method: revision === undefined ? 'GET' : 'PUT',
        headers: { ...(token && { Authorization: 'Bearer ' + token }), 'Content-Type': 'application/json' },
        body: revision === undefined ? undefined : JSON.stringify({ baseRevision: revision, document: payload }),
      });
    assert.equal((await request()).status, 401);
    assert.equal((await request('invalid', 0)).status, 401);
    assert.equal((await request('alice-token', -1)).status, 400);
    assert.equal((await request('alice-token', 0)).status, 201);
    assert.deepEqual(await (await request('alice-token')).json(), { id: 'room', revision: 1, document });
    assert.equal((await request('bob-token')).status, 404);
    assert.equal((await request('bob-token', 1)).status, 404);
    assert.equal((await request('bob-token', 0, { ...document, w: 700 })).status, 201);
    const duplicate = await request('alice-token', 0);
    assert.equal(duplicate.status, 409);
    assert.deepEqual(await duplicate.json(), { error: 'revision_conflict', revision: 1 });
    assert.deepEqual(await (await request('alice-token')).json(), { id: 'room', revision: 1, document });

    const authorization = { Authorization: 'Bearer alice-token' };
    const unsupported = await fetch(url, { method: 'POST', headers: authorization });
    assert.equal(unsupported.status, 405);
    assert.equal(unsupported.headers.get('Allow'), 'GET, PUT');
    const wrongContentType = await fetch(url, { method: 'PUT', headers: authorization, body: '{}' });
    assert.equal(wrongContentType.status, 415);
    const invalidJson = await fetch(url, {
      method: 'PUT',
      headers: { ...authorization, 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(invalidJson.status, 400);
    assert.deepEqual(await invalidJson.json(), { error: 'invalid_json' });
    const changes = await Promise.all([
      request('alice-token', 1, { ...document, w: 450 }),
      request('alice-token', 1, { ...document, w: 460 }),
    ]);
    assert.deepEqual(changes.map(response => response.status).sort(), [200, 409]);
    const saved = await changes.find(response => response.ok)!.json();
    assert.equal(saved.revision, 2);
    await stop();
    server = createProjectServer(db, credentials);
    url = await start();
    assert.deepEqual(await (await request('alice-token')).json(), saved);
    assert.equal((await (await request('bob-token')).json()).document.w, 700);
  } finally {
    if (server.listening) await stop();
    await rm(dir, { recursive: true, force: true });
  }
});


test('project routes and the application share one HTTP origin', async () => {
  const server = createProjectServer(':memory:', new Map([['alice-token', 'alice']]), (req, res) => {
    res.end(req.url === '/' ? 'planner' : 'other application route');
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert(address && typeof address !== 'string');
    const origin = 'http://127.0.0.1:' + address.port;
    assert.equal(await (await fetch(origin)).text(), 'planner');
    assert.equal((await fetch(origin + '/api/projects/room')).status, 401);
    assert.equal((await fetch(origin + '/api/projects/invalid.id')).status, 404);
  } finally {
    server.close();
    await once(server, 'close');
  }
});
