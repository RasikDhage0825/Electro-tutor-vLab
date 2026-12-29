const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../server');

test('assistant validates, authenticates and forwards same-origin requests', async t => {
    let upstream;
    const server = createApp({
        env: { NODE_ENV: 'production', LAB_ACCESS_PASSWORD: 'test-only', GROQ_API_KEY: 'test-key' },
        fetchUpstream: async (_, request) => {
            upstream = JSON.parse(request.body);
            return Response.json({ choices: [{ message: { content: '{"score":1}' } }] });
        }
    }).listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');

    const url = 'http://127.0.0.1:' + server.address().port;
    const authorization = 'Basic ' + Buffer.from('lab:test-only').toString('base64');
    function send(payload, headers = {}) {
        return fetch(url + '/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', authorization, ...headers },
            body: JSON.stringify(payload)
        });
    }
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { authorization } })).status, 200);
    assert.equal((await send({ message: 'Hello' }, { Origin: 'https://other.example' })).status, 403);
    assert.equal((await send({ message: 42 })).status, 400);
    const response = await send({ message: 'Classify this in JSON', systemPrompt: 'Return JSON', json: true }, { Origin: url });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).reply, '{"score":1}');
    assert.deepEqual(upstream.response_format, { type: 'json_object' });
    assert.equal(upstream.messages[0].content, 'Return JSON');
});
