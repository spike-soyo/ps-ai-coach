const express = require('express');
const router = express.Router();
const config = require('../config');
const aiClient = require('../services/claude-client');
const providers = require('../services/providers');
const store = require('../services/conversation-store');

// ---------------------------------------------------------------------------
// GET /models — Return all available models grouped by provider
// ---------------------------------------------------------------------------
router.get('/models', (_req, res) => {
  try {
    const allModels = providers.getAllModels();
    // Group by provider for nice UI display
    const grouped = {};
    for (const m of allModels) {
      if (!grouped[m.providerId]) {
        grouped[m.providerId] = {
          id: m.providerId,
          name: m.providerName,
          website: providers.getProvider(m.providerId)?.website || '',
          models: [],
        };
      }
      grouped[m.providerId].models.push({
        id: m.id,
        name: m.name,
        vision: m.vision,
      });
    }
    res.json(Object.values(grouped));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// POST /chat — Send a message and get an AI coaching response
// ---------------------------------------------------------------------------
router.post('/chat', async (req, res) => {
  try {
    const { conversationId, message, docContext, imageBase64, apiKey, model } = req.body;

    // --- Validation ---
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message is required.' });
    }
    if (message.length > 10000) {
      return res.status(400).json({ error: 'Message too long (max 10,000 characters).' });
    }

    // --- Resolve provider by model ---
    const resolvedModel = model || config.defaultModel;
    const resolved = providers.resolveProviderByModel(resolvedModel);
    if (!resolved) {
      return res.status(400).json({ error: `Unknown model: ${resolvedModel}. Check /models for available options.` });
    }
    const { provider, providerId } = resolved;

    // --- Resolve API key ---
    const resolvedApiKey = providers.resolveApiKey(providerId, apiKey);
    if (!resolvedApiKey) {
      return res.status(401).json({
        error: `No API key for ${provider.name}. Set ${provider.apiKeyEnv} in server/.env or enter it in Settings.`,
      });
    }

    // --- Get or create conversation ---
    let conversation = null;
    if (conversationId) {
      conversation = store.getConversation(conversationId);
    }
    if (!conversation) {
      conversation = store.createConversation();
    }

    // --- Store user message ---
    store.addMessage(conversation.id, 'user', message.trim());
    conversation = store.getConversation(conversation.id);

    // --- Build history ---
    const history = conversation.messages
      .slice(-config.maxHistoryMessages)
      .map((m) => ({ role: m.role, content: m.content }));

    // --- Call AI ---
    const aiResponse = await aiClient.sendMessage(
      resolvedApiKey,
      resolvedModel,
      provider,
      history,
      docContext || null,
      imageBase64 || null,
    );

    // --- Store AI response ---
    store.addMessage(conversation.id, 'assistant', aiResponse);
    conversation = store.getConversation(conversation.id);

    // --- Respond ---
    res.json({
      conversationId: conversation.id,
      content: aiResponse,
      title: conversation.title,
      model: resolvedModel,
      provider: provider.name,
    });
  } catch (error) {
    console.error('[chat] Error:', error.message);

    if (error.status === 401 || error.status === 403) {
      return res.status(401).json({ error: 'Invalid API key. Please check your configuration.' });
    }
    if (error.status === 429) {
      return res.status(429).json({ error: 'Rate limited. Please wait a moment.' });
    }
    if (error.status === 502 || error.status === 503 || error.status === 529) {
      return res.status(503).json({ error: 'AI service temporarily unavailable.' });
    }
    res.status(500).json({ error: error.message || 'Unexpected error.' });
  }
});

// ---------------------------------------------------------------------------
// GET /conversations
// ---------------------------------------------------------------------------
router.get('/conversations', (_req, res) => {
  try {
    res.json(store.listConversations());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// GET /conversations/:id — Full conversation with messages
// ---------------------------------------------------------------------------
router.get('/conversations/:id', (req, res) => {
  const conv = store.getConversation(req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
  res.json(conv);
});

// ---------------------------------------------------------------------------
// PATCH /conversations/:id — Rename conversation
// ---------------------------------------------------------------------------
router.patch('/conversations/:id', (req, res) => {
  const conv = store.getConversation(req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
  if (req.body.title) {
    conv.title = req.body.title;
    conv.updatedAt = new Date().toISOString();
    store._writeConversation(conv);
  }
  res.json({ id: conv.id, title: conv.title });
});

// ---------------------------------------------------------------------------
// DELETE /conversations/:id
// ---------------------------------------------------------------------------
router.delete('/conversations/:id', (req, res) => {
  const success = store.deleteConversation(req.params.id);
  if (success) {
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Conversation not found.' });
  }
});

module.exports = router;
