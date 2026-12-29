require('dotenv').config({ quiet: true });
const express = require('express');
const { timingSafeEqual } = require('node:crypto');
const path = require('node:path');

function createApp({ fetchUpstream = fetch, env = process.env } = {}) {
    const app = express();
    app.disable('x-powered-by');
    const keys = [env.GROQ_API_KEY, env.GROQ_API_KEY_1, env.GROQ_API_KEY_2, env.GROQ_API_KEY_3].filter(Boolean);
    const password = env.LAB_ACCESS_PASSWORD;
    let keyIndex = 0;
    let requestCount = 0;
    let windowEnd = 0;

    if (password) {
        app.use((req, res, next) => {
            const expected = Buffer.from('Basic ' + Buffer.from('lab:' + password).toString('base64'));
            const provided = Buffer.from(req.get('authorization') || '');
            if (provided.length === expected.length && timingSafeEqual(provided, expected)) return next();
            res.set('WWW-Authenticate', 'Basic realm="Electro-Tutor", charset="UTF-8"');
            res.status(401).send('Sign in to Electro-Tutor.');
        });
    }

    app.use(express.static(path.join(__dirname, 'public')));
    app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

    app.post('/gemini', (req, res, next) => {
        const origin = req.get('origin');
        if (req.get('sec-fetch-site') === 'cross-site' ||
            (origin && !['http://', 'https://'].some(protocol => origin === protocol + req.get('host')))) {
            return res.status(403).json({ error: 'Cross-origin requests are disabled.' });
        }
        if (!req.is('application/json')) return res.status(415).json({ error: 'Expected JSON.' });
        next();
    }, express.json({ limit: '24kb' }), async (req, res) => {
        const { message, systemPrompt = 'You are a concise electronics tutor.', json = false } = req.body || {};
        if (typeof message !== 'string' || !message.trim() || message.length > 6000 ||
            typeof systemPrompt !== 'string' || !systemPrompt.trim() || systemPrompt.length > 12000 ||
            typeof json !== 'boolean') {
            return res.status(400).json({ error: 'Invalid assistant request.' });
        }
        if (!keys.length || (!password && (env.NODE_ENV === 'production' || env.RENDER || (env.HOST && env.HOST !== '127.0.0.1' && env.HOST !== 'localhost')))) {
            return res.status(503).json({ error: 'The assistant is unavailable. Check the server configuration.' });
        }
        const now = Date.now();
        if (now >= windowEnd) {
            requestCount = 0;
            windowEnd = now + 60000;
        }
        if (requestCount >= 60) {
            res.set('Retry-After', String(Math.ceil((windowEnd - now) / 1000)));
            return res.status(429).json({ error: 'Too many assistant requests. Try again shortly.' });
        }
        requestCount++;

        const payload = {
            model: 'llama-3.1-8b-instant',
            messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: message }],
            max_completion_tokens: 512
        };
        if (json) payload.response_format = { type: 'json_object' };

        const key = keys[keyIndex];
        keyIndex = (keyIndex + 1) % keys.length;
        try {
            const response = await fetchUpstream('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(15000)
            });
            if (!response.ok) return res.status(502).json({ error: 'The AI provider could not complete the request.' });
            const data = await response.json();
            const reply = data.choices?.[0]?.message?.content;
            if (typeof reply !== 'string' || !reply.trim()) {
                return res.status(502).json({ error: 'The AI provider returned an empty reply.' });
            }
            res.json({ reply });
        } catch (error) {
            const timedOut = error.name === 'TimeoutError';
            res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'The AI provider timed out.' : 'The AI provider is unavailable.' });
        }
    });

    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        if (error.status === 413) return res.status(413).json({ error: 'Request is too large.' });
        if (error.status === 400) return res.status(400).json({ error: 'Malformed JSON.' });
        res.status(500).json({ error: 'Internal server error.' });
    });
    return app;
}

if (require.main === module) {
    const port = Number(process.env.PORT || 3000);
    const host = process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
    createApp().listen(port, host, () => console.log('Electro-Tutor listening on ' + host + ':' + port));
}

module.exports = { createApp };
