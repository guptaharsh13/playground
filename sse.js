const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 3000;


// Allow your static client or any site to connect (adjust in prod)
app.use(cors());


// Simple root page to confirm server running
app.get('/', (req, res) => res.send('SSE server running'));


// SSE endpoint
app.get('/events', (req, res) => {
    // Required headers for SSE
    // res.set({
    //     'Content-Type': 'text/event-stream',
    //     'Cache-Control': 'no-cache',
    //     'Connection': 'keep-alive',
    // });


    // Send a comment to keep connection alive in some proxies
    res.write(': connected\n\n');


    // Optional: If client sends Last-Event-ID header you can read it here:
    const lastEventId = req.headers['last-event-id'] || null;
    if (lastEventId) {
        console.log('Client resumed from id', lastEventId);
    }


    let id = 0;


    // Helper to send an SSE event
    function sendEvent(data, eventName = null) {
        id += 1;
        if (eventName) {
            res.write(`event: ${eventName}\n`);
        }
        // `id` helps the client know the last received event (for reconnection).
        res.write(`id: ${id}\n`);


        // `data:` lines may be multiline; each line must start with `data:`
        const payload = typeof data === 'string' ? data : JSON.stringify(data);
        res.write(`data: ${payload}\n\n`);
    }


    // Send an initial welcome event
    sendEvent({ msg: 'welcome', time: new Date().toISOString() }, 'welcome');


    // Periodic updates every 3 seconds
    const interval = setInterval(() => {
        const payload = {
            seq: id,
            value: Math.random(),
            time: new Date().toISOString(),
        };
        sendEvent(payload, 'tick');
    }, 3000);


    // A special event after 10 seconds
    const timeout = setTimeout(() => {
        sendEvent({ msg: 'special event fired' }, 'special');
    }, 10000);


    // Handle client disconnect
    req.on('close', () => {
        clearInterval(interval);
        clearTimeout(timeout);
        console.log('Client disconnected');
        // Note: don't call res.end() here — connection already closed by client
    });
});


app.listen(port, () => console.log(`SSE server listening on http://localhost:${port}`));