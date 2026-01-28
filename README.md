# Voice Browser Bridge

🎤 Real-time voice narration for AI browser control.

Speak while your AI watches the screen — voice-annotated browser automation.

## Features

- 🎙️ Browser-native mic capture (Web Speech API)
- ⚡ Real-time transcription (no API keys needed)
- 🔗 WebSocket relay to AI agents
- 🖥️ Works with any CDP-based browser control

## Quick Start

```bash
# Clone and serve
git clone https://github.com/coolrey3/voice-browser-bridge.git
cd voice-browser-bridge
npx serve .
```

Open http://localhost:3000 and allow mic access.

## Integration

Works with:
- [Clawdbot](https://github.com/clawdbot/clawdbot) browser relay
- Any system that can receive WebSocket messages

## How It Works

1. Open the bridge page in your browser
2. Click "Start Listening"
3. Speak — your words appear in real-time
4. Transcripts are sent to your AI agent
5. AI can correlate voice with browser snapshots

## License

MIT

