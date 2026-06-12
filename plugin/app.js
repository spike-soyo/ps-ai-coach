/* ==========================================================================
   PS AI Coach v2 — app.js
   ========================================================================== */
(async function main() {
  // ── 1. Load persisted state ──────────────────────────────────────────────
  var settings = Storage.getSettings();
  var apiKeys = Storage.getApiKeys() || {};
  BridgeClient.setUrl(settings.serverUrl);

  // ── 2. Init UI ──────────────────────────────────────────────────────────
  ChatUI.init({
    send: onSend, newConv: onNew, switchConv: onSwitch, modelChange: onModel,
    saveSettings: onSave, renameConv: onRename, deleteConv: onDelete, capture: onCapture, exportConv: onExport,
  });

  // ── 3. Health + load data ──────────────────────────────────────────────
  var ok = false;
  try { var h = await BridgeClient.health(); ok = h && h.status === 'ok'; } catch (_) {}
  ChatUI.setConn(ok);

  if (ok) {
    try {
      var groups = await BridgeClient.models();
      var all = [];
      for (var g = 0; g < groups.length; g++) {
        for (var m = 0; m < groups[g].models.length; m++) {
          var mo = groups[g].models[m];
          all.push({ id: mo.id, name: mo.name, providerId: groups[g].id, providerName: groups[g].name, vision: mo.vision });
        }
      }
      ChatUI.setModels(all, settings.model);
    } catch (_) {}
    try { ChatUI.renderConvs(await BridgeClient.convs()); } catch (_) { ChatUI.renderConvs(Storage.getConversationsMeta()); }
    ChatUI.setDocInfo(PsContext.summary());
  } else {
    ChatUI.setDocInfo('❌ 桥接服务未运行。请运行 start.cmd');
    ChatUI.renderConvs(Storage.getConversationsMeta());
  }

  // Restore active
  var activeId = Storage.getActiveId();
  if (activeId) { onSwitch(activeId, true); }

  ChatUI.populateSettings(settings, apiKeys);

  // ── 4. Poll doc context ─────────────────────────────────────────────────
  setInterval(function () { if (ok) ChatUI.setDocInfo(PsContext.summary()); }, 5000);

  // ── Handlers ────────────────────────────────────────────────────────────

  async function onSend(msg) {
    if (!msg) return;
    ChatUI.hideEmpty(); ChatUI.clearInput(); ChatUI.focusInput();

    var img = ChatUI.getImage();
    var ctx = ChatUI.getCtxToggle() ? PsContext.getContext() : null;

    ChatUI.addMsg('user', msg);
    ChatUI.scrollEnd(); ChatUI.showTyping(); ChatUI.scrollEnd();

    try {
      if (!ok) { try { await BridgeClient.health(); ok = true; ChatUI.setConn(true); } catch (_) { throw new Error('桥接服务未运行。'); } }
      var convId = Storage.getActiveId();
      var model = ChatUI.getModel();
      var ak = resolveApiKeyForModel(model);
      var resp = await BridgeClient.chat(convId, msg, ctx, img, ak, model);

      if (!convId || convId !== resp.conversationId) {
        Storage.setActiveId(resp.conversationId);
        ChatUI.setActive(resp.conversationId);
        await refreshConvs();
      }
      ChatUI.addMsg('assistant', resp.content);
      ChatUI.clearImage(); // clear screenshot after send
    } catch (e) {
      ChatUI.addMsg('assistant', '**❌ 错误**\n\n' + (e.message || '未知错误'), true);
    } finally {
      ChatUI.hideTyping(); ChatUI.scrollEnd();
    }
  }

  async function onNew() {
    Storage.setActiveId(null); ChatUI.setActive(null); ChatUI.clearMsgs(); ChatUI.showEmpty(); ChatUI.clearImage(); ChatUI.focusInput();
  }

  async function onSwitch(id, silent) {
    Storage.setActiveId(id); ChatUI.setActive(id); ChatUI.clearMsgs(); ChatUI.hideEmpty();
    if (ok) {
      try {
        var c = await BridgeClient.getConv(id);
        if (c && c.messages) { for (var i = 0; i < c.messages.length; i++) { ChatUI.addMsg(c.messages[i].role, c.messages[i].content); } }
      } catch (_) {}
    }
    if (!silent) ChatUI.scrollEnd();
  }

  async function onDelete(id) {
    try { await BridgeClient.delConv(id); } catch (_) {}
    if (Storage.getActiveId() === id) { Storage.setActiveId(null); ChatUI.clearMsgs(); ChatUI.showEmpty(); }
    await refreshConvs();
  }

  async function onRename(id, title) {
    try { await BridgeClient.rename(id, title); await refreshConvs(); } catch (_) {}
  }

  async function onExport(id) {
    try {
      var c = await BridgeClient.getConv(id);
      if (!c || !c.messages) return;
      var md = '# ' + (c.title || 'Conversation') + '\n\n';
      for (var i = 0; i < c.messages.length; i++) {
        md += '### ' + (c.messages[i].role === 'user' ? '🙋' : '🤖') + '\n\n' + c.messages[i].content + '\n\n---\n\n';
      }
      try { require('uxp').clipboard.copy({ text: md }); } catch (_) {}
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(md);
      alert('已导出到剪贴板 ✅');
    } catch (_) { alert('导出失败'); }
  }

  function onModel(id) { settings.model = id; Storage.setSettings(settings); }

  async function onSave(s) {
    settings.serverUrl = s.serverUrl; settings.model = s.model; Storage.setSettings(settings);
    if (s.apiKeys) { apiKeys = s.apiKeys; Storage.setApiKeys(s.apiKeys); }
    BridgeClient.setUrl(settings.serverUrl);
    try { await BridgeClient.health(); ok = true; ChatUI.setConn(true); } catch (_) { ok = false; ChatUI.setConn(false); }
  }

  // Expose save for inline onclick handler (UXP addEventListener compatibility)
  window._saveSettings = function () {
    var keys = {};
    var rows = document.querySelectorAll('#api-key-grid .api-row');
    for (var i = 0; i < rows.length; i++) {
      var p = rows[i].dataset.provider;
      var inp = rows[i].querySelector('input');
      if (p && inp) keys[p] = inp.value.trim();
    }
    var selModel = document.getElementById('set-model');
    var selServer = document.getElementById('set-server');
    onSave({ model: selModel ? selModel.value : settings.model, serverUrl: selServer ? selServer.value.trim() : settings.serverUrl, apiKeys: keys });
    document.getElementById('settings-bg').classList.add('hidden');
  };

  // ── Capture ─────────────────────────────────────────────────────────────
  async function onCapture() {
    ChatUI.setDocInfo('📷 截图中…');
    var b64 = await PsContext.captureThumbnail(1024);
    if (b64) {
      ChatUI.setImage(b64, '画布截图 (JPEG)');
      ChatUI.setDocInfo(PsContext.summary() + ' · 📷 已附加截图');
    } else {
      ChatUI.setDocInfo(PsContext.summary() + ' · ❌ 截图失败');
    }
  }

  // ── Helpers ─────────────────────────────────────────────────────────────
  async function refreshConvs() {
    try { var cs = await BridgeClient.convs(); Storage.setConversationsMeta(cs); ChatUI.renderConvs(cs); } catch (_) {}
  }

  function resolveApiKeyForModel(modelId) {
    // Walk model options to find provider
    var sel = document.getElementById('model-picker');
    for (var i = 0; i < sel.options.length; i++) {
      if (sel.options[i].value === modelId) {
        var parts = sel.options[i].textContent.split(' · ');
        if (parts.length >= 2) {
          var provName = parts[0];
          var map = { 'DeepSeek':'deepseek','OpenAI':'openai','Anthropic':'anthropic','Moonshot (Kimi)':'moonshot','Zhipu (GLM)':'zhipu','Qwen (Tongyi)':'qwen','Google Gemini':'gemini' };
          var pid = map[provName] || '';
          return apiKeys[pid] || '';
        }
      }
    }
    return '';
  }
})();
