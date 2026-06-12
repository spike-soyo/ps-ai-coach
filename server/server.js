const express = require('express');
const cors = require('cors');
const config = require('./config');
const chatRoutes = require('./routes/chat');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));   // larger for base64 screenshot support
app.use('/', chatRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', version: '2.0.0', defaultModel: config.defaultModel });
});

app.listen(config.port, '0.0.0.0', () => {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  PS AI Coach v2.0 — Multi-Provider Bridge Server');
  console.log(`  http://127.0.0.1:${config.port}`);
  console.log('  Providers: DeepSeek | OpenAI | Anthropic |');
  console.log('             Moonshot | Zhipu | Qwen | Gemini');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
});
