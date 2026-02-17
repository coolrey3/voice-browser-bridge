/**
 * Voice Browser Bridge - Server Tests
 *
 * Integration tests for the HTTP endpoints and WebSocket behaviour.
 * Uses Node's built-in http module to avoid external HTTP client deps in tests.
 */

const http = require('http');
const WebSocket = require('ws');
const createApp = require('../lib/createApp');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Make a GET request and return { statusCode, body }.
 * @param {string} url
 */
function get(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body }));
    }).on('error', reject);
  });
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('Voice Browser Bridge – HTTP endpoints', () => {
  let server;
  let baseUrl;

  beforeAll(done => {
    ({ server } = createApp());
    // Port 0 → OS assigns a free port (no conflicts)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      done();
    });
  });

  afterAll(done => {
    server.close(done);
  });

  // ── /health ───────────────────────────────────────────────────────────────

  test('GET /health → 200 with JSON body', async () => {
    const { statusCode, headers, body } = await get(`${baseUrl}/health`);
    expect(statusCode).toBe(200);
    expect(headers['content-type']).toMatch('application/json');
    const json = JSON.parse(body);
    expect(json).toHaveProperty('status', 'ok');
    expect(json).toHaveProperty('clients');
    expect(typeof json.clients).toBe('number');
  });

  // ── /transcripts ──────────────────────────────────────────────────────────

  test('GET /transcripts → 200 with empty JSON array initially', async () => {
    const { statusCode, headers, body } = await get(`${baseUrl}/transcripts`);
    expect(statusCode).toBe(200);
    expect(headers['content-type']).toMatch('application/json');
    const json = JSON.parse(body);
    expect(Array.isArray(json)).toBe(true);
    expect(json.length).toBe(0);
  });

  // ── 404 ───────────────────────────────────────────────────────────────────

  test('GET /unknown → 404', async () => {
    const { statusCode } = await get(`${baseUrl}/does-not-exist`);
    expect(statusCode).toBe(404);
  });

  test('GET /favicon.ico → 404', async () => {
    const { statusCode } = await get(`${baseUrl}/favicon.ico`);
    expect(statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// WebSocket behaviour
// ---------------------------------------------------------------------------

describe('Voice Browser Bridge – WebSocket', () => {
  let server;
  let wsUrl;

  beforeAll(done => {
    ({ server } = createApp());
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      wsUrl = `ws://127.0.0.1:${port}`;
      done();
    });
  });

  afterAll(done => {
    server.close(done);
  });

  test('client receives welcome message on connect', done => {
    const ws = new WebSocket(wsUrl);
    ws.on('message', data => {
      const msg = JSON.parse(data);
      expect(msg.type).toBe('welcome');
      expect(msg.message).toMatch(/Connected/i);
      expect(msg).toHaveProperty('serverTime');
      ws.close();
      done();
    });
    ws.on('error', done);
  });

  test('sending a voice_transcript → receives ack', done => {
    const ws = new WebSocket(wsUrl);
    let welcomed = false;

    ws.on('message', data => {
      const msg = JSON.parse(data);

      // Skip the welcome message, then send transcript
      if (msg.type === 'welcome') {
        welcomed = true;
        ws.send(JSON.stringify({
          type: 'voice_transcript',
          text: 'hello world',
          timestamp: new Date().toISOString()
        }));
        return;
      }

      // Expect an ack next
      if (welcomed && msg.type === 'ack') {
        expect(msg.received).toBe('hello world');
        ws.close();
        done();
      }
    });
    ws.on('error', done);
  });

  test('transcript stored and visible on /transcripts endpoint', done => {
    // Use a fresh app instance so we start with a clean transcript list
    const freshApp = createApp();
    freshApp.server.listen(0, '127.0.0.1', () => {
      const { port } = freshApp.server.address();
      const localWsUrl = `ws://127.0.0.1:${port}`;
      const localBaseUrl = `http://127.0.0.1:${port}`;

      const ws = new WebSocket(localWsUrl);
      ws.on('message', async data => {
        const msg = JSON.parse(data);
        if (msg.type === 'welcome') {
          ws.send(JSON.stringify({
            type: 'voice_transcript',
            text: 'stored transcript test',
            timestamp: '2026-02-17T00:00:00.000Z'
          }));
          return;
        }
        if (msg.type === 'ack') {
          // Now check the /transcripts endpoint
          try {
            const { body } = await get(`${localBaseUrl}/transcripts`);
            const transcripts = JSON.parse(body);
            expect(transcripts.length).toBe(1);
            expect(transcripts[0].text).toBe('stored transcript test');
            expect(transcripts[0].language).toBe('en-US');
          } finally {
            ws.close();
            freshApp.server.close(done);
          }
        }
      });
      ws.on('error', err => {
        freshApp.server.close(() => done(err));
      });
    });
  });

  test('malformed JSON does not crash the server', done => {
    const ws = new WebSocket(wsUrl);
    ws.on('message', data => {
      const msg = JSON.parse(data);
      if (msg.type === 'welcome') {
        // Send garbage
        ws.send('not json {{{');
        // Server should stay alive — verify by sending a valid ping right after
        setTimeout(() => {
          get(`http://127.0.0.1:${server.address().port}/health`)
            .then(({ statusCode }) => {
              expect(statusCode).toBe(200);
              ws.close();
              done();
            })
            .catch(done);
        }, 100);
      }
    });
    ws.on('error', done);
  });
});

// ---------------------------------------------------------------------------
// createApp unit tests
// ---------------------------------------------------------------------------

describe('createApp – unit', () => {
  test('returns server, wss, and recentTranscripts', () => {
    const app = createApp();
    expect(app).toHaveProperty('server');
    expect(app).toHaveProperty('wss');
    expect(app).toHaveProperty('recentTranscripts');
    expect(Array.isArray(app.recentTranscripts)).toBe(true);
    // Clean up (don't listen, just make sure the objects are created)
    app.wss.close();
  });

  test('recentTranscripts starts empty', () => {
    const { recentTranscripts, wss } = createApp();
    expect(recentTranscripts.length).toBe(0);
    wss.close();
  });
});
