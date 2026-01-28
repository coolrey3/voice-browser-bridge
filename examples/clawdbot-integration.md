# Clawdbot Integration Guide

## Overview

Voice Browser Bridge allows you to narrate while your AI controls your browser. This creates a powerful workflow where you can explain what you're seeing in real-time.

## Setup

### 1. Start the Voice Bridge Server

On your machine (same one running the browser):

```bash
cd voice-browser-bridge
npm install
npm start
```

The server will start on `ws://localhost:8765`

### 2. Open the Voice Bridge UI

Open http://localhost:8765 in a tab in the same browser you're using with the Clawdbot browser relay.

### 3. Configure Your AI

Tell your AI agent that you have a voice bridge running. Example prompt:

```
I have Voice Browser Bridge running at ws://localhost:8765.
You can:
1. Take browser snapshots to see what I'm looking at
2. Poll http://localhost:8765/transcripts to get my voice narration
3. Combine both to understand context

When I say "let me show you something", take a snapshot and check my recent transcripts.
```

## Workflow Example

1. **You**: Open the voice bridge, click "Start Listening"
2. **You**: Navigate to a webpage you want to discuss
3. **You**: (Speaking) "So this is the dashboard I was telling you about. See how the metrics are displayed? I think we could improve the layout..."
4. **AI**: Takes snapshot + reads transcripts, understands the full context
5. **AI**: "I can see the dashboard. The metrics panel on the right could use a card-based layout instead of the current list view. Would you like me to create a mockup?"

## API Endpoints

### GET /transcripts

Returns recent voice transcripts:

```json
[
  {
    "text": "This is what I said",
    "timestamp": "2024-01-28T03:45:00.000Z",
    "language": "en-US"
  }
]
```

### WebSocket Protocol

Connect to `ws://localhost:8765` to receive real-time transcripts:

```json
{
  "type": "broadcast_transcript",
  "text": "Real-time speech text",
  "timestamp": "2024-01-28T03:45:00.000Z",
  "language": "en-US"
}
```

## Advanced: Webhook Integration

Forward transcripts to Clawdbot directly:

```bash
WEBHOOK_URL=http://your-clawdbot-gateway/webhook npm start
```

## Tips

- Keep the voice bridge tab open while working
- Speak naturally — the Web Speech API handles pauses well
- Use "immediate" mode for real-time narration
- Use "sentence" mode for cleaner transcript chunks
- The transcript history is available even if WebSocket isn't connected
