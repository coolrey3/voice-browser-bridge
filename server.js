#!/usr/bin/env node
/**
 * Voice Browser Bridge - Entry Point
 *
 * Receives voice transcripts from the browser and can forward them to:
 * - Console (for debugging)
 * - Webhook URL (for integration with Clawdbot, n8n, etc.)
 * - File (for logging)
 *
 * For the core app logic (HTTP + WebSocket setup) see lib/createApp.js.
 */

const createApp = require('./lib/createApp');

const PORT = process.env.PORT || 8765;

const { server, wss } = createApp();

console.log(`
╔═══════════════════════════════════════════════════════════════╗
║           🎤 Voice Browser Bridge Server                       ║
╠═══════════════════════════════════════════════════════════════╣
║  Starting server on port ${PORT}                                 ║
║                                                               ║
║  Open in browser: http://localhost:${PORT}                       ║
║  WebSocket URL:   ws://localhost:${PORT}                         ║
║                                                               ║
║  Endpoints:                                                   ║
║    GET /           - Voice capture UI                         ║
║    GET /health     - Server health check                      ║
║    GET /transcripts - Recent transcripts (JSON)               ║
║                                                               ║
║  Environment variables:                                       ║
║    WEBHOOK_URL  - Forward transcripts to this URL             ║
║    LOG_FILE     - Write transcripts to this file              ║
╚═══════════════════════════════════════════════════════════════╝
`);

// Start server
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\nShutting down...');
  wss.clients.forEach(client => client.close());
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
