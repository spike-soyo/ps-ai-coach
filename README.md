# PS AI Coach — Photoshop AI Editing Assistant

An Adobe Photoshop UXP plugin that acts as your personal AI editing coach. Ask questions in natural language and get step-by-step Photoshop editing advice — directly inside the Photoshop panel.

## What It Does

Unlike existing "AI image generation" plugins, this is an **AI tutor**: it gives you textual guidance on how to use Photoshop tools and techniques to achieve your editing goals.

**Example questions:**
- "如何让这张照片的肤色看起来更自然？"
- "怎么给照片添加柔光效果？"
- "How do I remove a watermark from this image?"
- "怎样调出电影感的色调？"

The AI responds with numbered steps, keyboard shortcuts, and pro tips — referencing your current document's properties (dimensions, layers, color mode).

## Architecture

```
┌──────────────────────┐      ┌─────────────────┐      ┌────────────┐
│ Photoshop UXP Panel  │ ───→ │ Bridge Server    │ ───→ │ Claude API │
│ (Chat UI)            │ ←─── │ (Node.js local)  │ ←─── │ (Anthropic) │
└──────────────────────┘      └─────────────────┘      └────────────┘
```

The UXP plugin cannot call external APIs directly due to Photoshop's sandbox, so a lightweight local Node.js server proxies requests to the Anthropic Claude API.

## Requirements

- **Adobe Photoshop 2021+ (v23.0+)** with UXP support
- **Node.js 18+** installed on your machine
- **Anthropic API key** ([console.anthropic.com](https://console.anthropic.com/))

## Quick Start

### 1. Set up the Bridge Server

```bash
cd server
copy .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
npm install
npm start
```

Or double-click `start.cmd` on Windows.

### 2. Load the Plugin in Photoshop

**Method A — UXP Developer Tool (recommended):**
1. Download [Adobe UXP Developer Tool](https://developer.adobe.com/photoshop/uxp/guides/developing/)
2. Click "Add Plugin" → select the `plugin/` folder
3. Click "Load"

**Method B — Manual install:**
1. Copy the `plugin/` folder to Photoshop's plugins directory:
   - Windows: `C:\Program Files\Adobe\Adobe Photoshop <version>\Plug-ins\`
2. Restart Photoshop
3. Find the panel at: **Plugins → AI Editing Coach**

### 3. Start Editing

Open the panel (docked on the right), type a question, and press Enter. The AI will respond with editing advice.

## Settings

Click the ⚙ gear icon to configure:

| Setting | Description |
|---------|-------------|
| API Key | Your Anthropic API key (optional if set in server/.env) |
| Model | Claude Opus/Sonnet/Haiku |
| Server URL | Bridge server address (default: http://127.0.0.1:31888) |

## Features

- **Context-aware advice** — automatically sends document dimensions, layer info, color mode
- **Multiple conversations** — create, switch, and delete chat sessions
- **Markdown rendering** — formatted responses with code blocks, lists, and bold text
- **Copy to clipboard** — one-click copy of AI responses
- **Dark theme** — matches Photoshop's native dark UI
- **Persistent settings** — survives Photoshop restarts
- **Keyboard shortcuts** — Enter to send, Shift+Enter for newline

## Project Structure

```
├── plugin/                  # UXP Plugin (loaded into Photoshop)
│   ├── manifest.json        # Plugin manifest
│   ├── index.html           # Panel UI
│   ├── style.css            # Dark theme styles
│   ├── app.js               # Main orchestrator
│   ├── chat-ui.js           # Chat UI + Markdown renderer
│   ├── ps-context.js        # Photoshop document metadata capture
│   ├── storage.js           # localStorage wrapper
│   └── bridge-client.js     # Bridge server HTTP client
├── server/                  # Local bridge server
│   ├── server.js            # Express entry point
│   ├── config.js            # Configuration
│   ├── routes/chat.js       # Chat API endpoints
│   └── services/
│       ├── claude-client.js # Anthropic SDK wrapper
│       └── conversation-store.js  # JSON file persistence
├── start.cmd                # Windows startup script
└── README.md
```

## License

MIT
