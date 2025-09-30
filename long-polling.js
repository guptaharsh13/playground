const express = require('express');
const cors = require('cors');
const { EventEmitter } = require('events');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;

// Central event bus. In production, use Redis or another broker for multi-process.
const bus = new EventEmitter();
bus.setMaxListeners(1000); // avoid warnings for demo

// Long-poll endpoint:
// Client: GET /lp?clientId=abc
// Server: holds request until an event for that client (or broadcast) occurs or timeout
app.get('/lp', (req, res) => {
    const clientId = req.query.clientId || 'anonymous';
    // optional: ?since=123 to only get newer events
    const timeoutMs = 30000; // hold for up to 30s

    // helper to send a JSON response and finish the request
    function sendAndFinish(payload) {
        if (!res.writableEnded) {
            res.json(payload);
        }
    }

    // Event handler — when a relevant event fires, return it
    function onEvent(event) {
        // event: { target, data }
        // target can be clientId or 'broadcast'
        if (event.target === 'broadcast' || event.target === clientId) {
            sendAndFinish({ ok: true, event });
            cleanup();
        }
    }

    // cleanup function
    function cleanup() {
        clearTimeout(timer);
        bus.removeListener('message', onEvent);
    }

    // register listener
    bus.on('message', onEvent);

    // timeout fallback: no event arrived in time
    const timer = setTimeout(() => {
        sendAndFinish({ ok: true, event: null, timeout: true });
        cleanup();
    }, timeoutMs);

    // If client disconnects (cancels request), cleanup to avoid memory leak
    req.on('close', () => {
        cleanup();
    });
});

// Simple endpoint to push events (for demo / testing)
// POST /push { target: "<clientId>|broadcast", data: { ... } }
app.post('/push', (req, res) => {
    const payload = req.body || {};
    const target = payload.target || 'broadcast';
    const data = payload.data || { msg: 'hello' };
    bus.emit('message', { target, data, ts: Date.now() });
    res.json({ pushed: true });
});

app.listen(PORT, () => {
    console.log(`Long-poll server listening on http://localhost:${PORT}`);
});
