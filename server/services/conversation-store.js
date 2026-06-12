const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');

// ---------------------------------------------------------------------------
// Ensure the conversations directory exists
// ---------------------------------------------------------------------------
function ensureDir() {
  if (!fs.existsSync(config.conversationsDir)) {
    fs.mkdirSync(config.conversationsDir, { recursive: true });
  }
}

// ---------------------------------------------------------------------------
// Sanitize conversation ID to prevent path traversal
// ---------------------------------------------------------------------------
function sanitizeId(id) {
  return id.replace(/[^a-zA-Z0-9_-]/g, '');
}

function filePath(id) {
  return path.join(config.conversationsDir, `${sanitizeId(id)}.json`);
}

// ---------------------------------------------------------------------------
// CRUD operations
// ---------------------------------------------------------------------------
function createConversation() {
  ensureDir();
  const id = uuidv4();
  const conversation = {
    id,
    title: 'New Conversation',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [],
  };
  fs.writeFileSync(filePath(id), JSON.stringify(conversation, null, 2), 'utf-8');
  return conversation;
}

function getConversation(id) {
  const fp = filePath(id);
  if (!fs.existsSync(fp)) return null;
  try {
    return JSON.parse(fs.readFileSync(fp, 'utf-8'));
  } catch {
    return null;
  }
}

function addMessage(id, role, content) {
  const conversation = getConversation(id);
  if (!conversation) return null;

  conversation.messages.push({
    role,
    content,
    timestamp: new Date().toISOString(),
  });

  // Auto-title from the first user message
  if (conversation.title === 'New Conversation' && role === 'user') {
    const text = content.replace(/\n/g, ' ').trim();
    conversation.title = text.substring(0, 50) + (text.length > 50 ? '…' : '');
  }

  // Trim history
  if (conversation.messages.length > config.maxHistoryMessages * 2) {
    conversation.messages = conversation.messages.slice(-config.maxHistoryMessages * 2);
  }

  conversation.updatedAt = new Date().toISOString();
  fs.writeFileSync(filePath(id), JSON.stringify(conversation, null, 2), 'utf-8');
  return conversation;
}

function listConversations() {
  ensureDir();
  const files = fs.readdirSync(config.conversationsDir).filter((f) => f.endsWith('.json'));
  return files
    .map((f) => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(config.conversationsDir, f), 'utf-8'));
        return {
          id: data.id,
          title: data.title,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          messageCount: data.messages ? data.messages.length : 0,
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function deleteConversation(id) {
  const fp = filePath(id);
  if (fs.existsSync(fp)) {
    fs.unlinkSync(fp);
    return true;
  }
  return false;
}

// Internal: write a pre-modified conversation object
function _writeConversation(conversation) {
  fs.writeFileSync(filePath(conversation.id), JSON.stringify(conversation, null, 2), 'utf-8');
}

module.exports = {
  createConversation,
  getConversation,
  addMessage,
  listConversations,
  deleteConversation,
  _writeConversation,
};
