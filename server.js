#!/usr/bin/env node
/**
 * Voice Browser Bridge - WebSocket Server
 * 
 * Receives voice transcripts from the browser and can forward them to:
 * - Console (for debugging)
 * - Webhook URL (for integration with Clawdbot, n8n, etc.)
 * - File (for logging)
 */

const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Configuration
const PORT = process.env.PORT || 8765;
const WEBHOOK_URL = process.env.WEBHOOK_URL || '';
const LOG_FILE = process.env.LOG_FILE || '';

// Create HTTP server for serving static files
const server = http.createServer((req, res) => {
  // Serve index.html for root
  if (req.url === '/' || req.url === '/index.html') {
    const filePath = path.join(__dirname, 'index.html');
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Error loading index.html');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
    return;
  }
  
  // Health check endpoint
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', clients: wss.clients.size }));
    return;
  }
  
  // Recent transcripts endpoint
  if (req.url === '/transcripts') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(recentTranscripts));
    return;
  }
  
  res.writeHead(404);
  res.end('Not found');
});

// Create WebSocket server
const wss = new WebSocket.Server({ server });

// Store recent transcripts in memory
const recentTranscripts = [];
const MAX_TRANSCRIPTS = 100;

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

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  console.log(`\n✅ Client connected from ${clientIp}`);
  console.log(`   Total clients: ${wss.clients.size}`);
  
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);
      
      if (message.type === 'voice_transcript') {
        const transcript = {
          text: message.text,
          timestamp: message.timestamp || new Date().toISOString(),
          language: message.language || 'en-US'
        };
        
        // Log to console
        console.log(`\n🎤 [${transcript.timestamp}] ${transcript.text}`);
        
        // Store in memory
        recentTranscripts.push(transcript);
        if (recentTranscripts.length > MAX_TRANSCRIPTS) {
          recentTranscripts.shift();
        }
        
        // Forward to webhook if configured
        if (WEBHOOK_URL) {
          try {
            const fetch = (await import('node-fetch')).default;
            await fetch(WEBHOOK_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(transcript)
            });
            console.log('   → Forwarded to webhook');
          } catch (e) {
            console.error('   ✗ Webhook error:', e.message);
          }
        }
        
        // Write to log file if configured
        if (LOG_FILE) {
          const logLine = `${transcript.timestamp}\t${transcript.text}\n`;
          fs.appendFile(LOG_FILE, logLine, (err) => {
            if (err) console.error('   ✗ Log file error:', err.message);
          });
        }
        
        // Broadcast to all other connected clients (useful for monitoring)
        wss.clients.forEach(client => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({
              type: 'broadcast_transcript',
              ...transcript
            }));
          }
        });
        
        // Send acknowledgment
        ws.send(JSON.stringify({ type: 'ack', received: transcript.text.substring(0, 50) }));
      }
    } catch (e) {
      console.error('Error processing message:', e);
    }
  });
  
  ws.on('close', () => {
    console.log(`\n❌ Client disconnected. Remaining: ${wss.clients.size}`);
  });
  
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
  
  // Send welcome message
  ws.send(JSON.stringify({
    type: 'welcome',
    message: 'Connected to Voice Browser Bridge',
    serverTime: new Date().toISOString()
  }));
});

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
