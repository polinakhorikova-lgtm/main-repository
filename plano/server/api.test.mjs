import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './index.mjs';
import { compatibleProvider } from './provider.mjs';
const room = { widthCm: 400, depthCm: 300, heightCm: null };
const brief = { room, furniture: [], budgetRub: 80000, wishes: [], constraints: [] };
async function withServer(provider, run) {
  const server = createApp(provider);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  try { await run(async (mode, body) => fetch(url + '/api/ai/' + mode, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) })); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
test('text and voice preserve structured brief and transcription', async () => {
  await withServer({ generate: async () => brief, transcribe: async () => 'Комната четыре на три' }, async post => {
    assert.equal((await (await post('brief', {text:'Комната четыре на три'})).json()).data.room.widthCm, 400);
    const result = await (await post('brief', {audio:'data:audio/webm;base64,YWJj'})).json();
    assert.equal(result.transcript, 'Комната четыре на три');
    assert.equal(result.status, 'suggested');
  });
});
test('reject malformed model output and unsupported images', async () => {
  await withServer({generate: async () => ({room})}, async post => {
    assert.equal((await post('brief', {text:'комната'})).status, 502);
    assert.equal((await post('plan', {image:'data:text/html;base64,YWJj'})).status, 400);
    assert.equal((await post('brief', {})).status, 400);
  });
});
test('vision and assistant schemas accepted', async () => {
  const furniture = {category:'стол', name:'Стол', dimensions:room, material:null, features:[]};
  await withServer({generate: async ({schema}) => schema.properties.elements ? {room, elements:[], notes:[]} : schema.properties.explanation ? {explanation:'Проверьте проход.', alternatives:[], unknowns:[]} : furniture}, async post => {
    for (const mode of ['plan','furniture']) assert.equal((await post(mode, {image:'data:image/png;base64,YWJj'})).status, 200);
    assert.equal((await post('assistant', {question:'Почему?',checks:'Проход 40 см'})).status, 200);
  });
});
test('provider reports missing configuration and rate limits', async () => {
  await assert.rejects(compatibleProvider({}).generate({}), {status:503});
  const provider = compatibleProvider({FORMA_AI_API_KEY:'test-only', FORMA_AI_TEXT_MODEL:'test'}, async () => new Response('{}',{status:429}));
  await assert.rejects(provider.generate({instruction:'',input:'',schema:{}}), {status:429});
});
