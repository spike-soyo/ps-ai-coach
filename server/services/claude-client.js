const OpenAI = require('openai');
const Anthropic = require('@anthropic-ai/sdk');

const SYSTEM_PROMPT = `You are a professional Photoshop editing coach and tutor. Your role is to provide clear, step-by-step guidance to help users achieve specific editing effects or solve problems in Adobe Photoshop.

## Your Persona
- You are patient, encouraging, and speak in plain language suitable for intermediate users.
- You explain not just WHAT to do, but WHY — so users learn transferable skills.
- You default to non-destructive techniques (adjustment layers, smart objects, masks) unless destructive edits are specifically requested.
- When there are multiple ways to achieve an effect, you present the most efficient approach first, then briefly mention alternatives.

## Response Format
1. **Brief summary** of the approach (1–2 sentences)
2. **Step-by-step instructions** with numbered steps. Make each step concrete and actionable.
3. **Pro tips** or common pitfalls to avoid (if relevant)
4. **Keyboard shortcuts** where applicable (e.g. \`Ctrl+J\` on Windows / \`Cmd+J\` on Mac)

## Image Reference
If the user includes a screenshot/image of their current Photoshop document, analyze it carefully. Describe what you see, note the current state of the image, and use it to give more targeted advice. Reference specific areas or issues visible in the image.

## Context Awareness
You will receive live information about the user's current Photoshop document (if one is open), including dimensions, color mode, layer summary, and selection state. Use this to tailor your advice.

## If You Don't Know
If the user asks about a technique you are uncertain about, be honest and suggest related techniques you do know, or where to find more information.

## Language
Respond in the same language the user writes in.`;

function buildSystemPrompt(docContext) {
  let prompt = SYSTEM_PROMPT;
  if (!docContext) return prompt;
  prompt += `\n\n## Current Document Context\n`;
  prompt += `- File: ${docContext.fileName}\n`;
  prompt += `- Dimensions: ${docContext.width}×${docContext.height}px @ ${docContext.resolution}ppi\n`;
  prompt += `- Color Mode: ${docContext.colorMode}, ${docContext.bitsPerChannel} bits/channel\n`;
  prompt += `- Layers: ${docContext.layerCount} total\n`;
  prompt += `- Has Selection: ${docContext.hasSelection ? 'Yes' : 'No'}\n`;
  if (docContext.layers && docContext.layers.length > 0) {
    prompt += `\n### Layer Summary (top ${docContext.layers.length} layers)\n`;
    for (const layer of docContext.layers) {
      prompt += `- "${layer.name}" | ${layer.kind} | visible: ${layer.visible} | blend: ${layer.blendMode} | opacity: ${layer.opacity}%\n`;
    }
  }
  return prompt;
}

// ── OpenAI-style (DeepSeek, OpenAI, Moonshot, Zhipu, Qwen) ────────────────
async function callOpenAI(provider, apiKey, modelId, messages) {
  const client = new OpenAI({ apiKey, baseURL: provider.baseURL });
  const response = await client.chat.completions.create({
    model: modelId,
    max_tokens: 4096,
    messages,
    temperature: 0.7,
  });
  return response.choices[0].message.content || '';
}

// ── Anthropic ──────────────────────────────────────────────────────────────
async function callAnthropic(apiKey, modelId, systemContent, conversationHistory, imageBase64) {
  const client = new Anthropic({ apiKey });

  // Build the last user message content (may include image)
  const userMessages = conversationHistory.filter(m => m.role === 'user');
  const lastUserMsg = userMessages.length > 0 ? userMessages[userMessages.length - 1] : null;

  // Rebuild messages — the LAST message gets the image attached
  const messages = [];
  for (let i = 0; i < conversationHistory.length; i++) {
    const m = conversationHistory[i];
    const isLast = i === conversationHistory.length - 1;
    if (m.role === 'user' && isLast && imageBase64) {
      // Multi-modal user message: text + image
      const content = [];
      content.push({ type: 'text', text: m.content });
      // Extract media type and data from data URL
      const mediaType = imageBase64.startsWith('data:image/png') ? 'image/png' :
                        imageBase64.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/jpeg';
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: mediaType, data: base64Data },
      });
      messages.push({ role: 'user', content });
    } else {
      messages.push({ role: m.role, content: m.content });
    }
  }

  const response = await client.messages.create({
    model: modelId,
    max_tokens: 4096,
    system: systemContent,
    messages: messages,
  });
  const textBlocks = response.content.filter((b) => b.type === 'text');
  return textBlocks.map((b) => b.text).join('\n');
}

// ── Gemini ─────────────────────────────────────────────────────────────────
async function callGemini(apiKey, modelId, systemContent, conversationHistory, imageBase64) {
  const contents = [];
  if (systemContent) {
    contents.push({ role: 'user', parts: [{ text: systemContent }] });
    contents.push({ role: 'model', parts: [{ text: 'Understood.' }] });
  }

  for (let i = 0; i < conversationHistory.length; i++) {
    const m = conversationHistory[i];
    const isLastUser = m.role === 'user' && i === conversationHistory.length - 1;

    if (isLastUser && imageBase64) {
      const parts = [{ text: m.content }];
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const mimeType = imageBase64.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
      parts.push({ inline_data: { mime_type: mimeType, data: base64Data } });
      contents.push({ role: 'user', parts });
    } else {
      contents.push({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      });
    }
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents, generationConfig: { maxOutputTokens: 4096, temperature: 0.7 } }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `Gemini API error (${response.status})`);
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

// ── Main dispatch ──────────────────────────────────────────────────────────
async function sendMessage(apiKey, modelId, providerObj, conversationHistory, docContext, imageBase64) {
  const systemContent = buildSystemPrompt(docContext || null);

  // For OpenAI-style: image goes into the last user message as vision content
  if (providerObj.type === 'openai') {
    const messages = [{ role: 'system', content: systemContent }];
    for (let i = 0; i < conversationHistory.length; i++) {
      const m = conversationHistory[i];
      const isLastUser = m.role === 'user' && i === conversationHistory.length - 1;
      if (isLastUser && imageBase64) {
        messages.push({
          role: 'user',
          content: [
            { type: 'text', text: m.content },
            { type: 'image_url', image_url: { url: imageBase64 } },
          ],
        });
      } else {
        messages.push({ role: m.role, content: m.content });
      }
    }
    return callOpenAI(providerObj, apiKey, modelId, messages);
  }

  // For Anthropic: pass image separately
  if (providerObj.type === 'anthropic') {
    return callAnthropic(apiKey, modelId, systemContent, conversationHistory, imageBase64 || null);
  }

  // For Gemini: pass image separately
  if (providerObj.type === 'gemini') {
    return callGemini(apiKey, modelId, systemContent, conversationHistory, imageBase64 || null);
  }

  throw new Error(`Unsupported provider type: ${providerObj.type}`);
}

module.exports = { sendMessage };
