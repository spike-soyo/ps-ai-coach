/* ==========================================================================
   PS AI Coach v2 — storage.js (minimal)
   ========================================================================== */
var Storage = (function () {
  var D = {
    settings: { serverUrl: 'http://127.0.0.1:31888', model: 'deepseek-v4-pro' },
    apiKeys: {},
    conversations: [],
    activeId: null,
  };

  function parse(raw) { if (raw === null || raw === undefined) return null; try { return JSON.parse(raw); } catch (_) { return null; } }
  function get(k) { var v = parse(localStorage.getItem(k)); return v !== null ? v : (D[k] !== undefined ? D[k] : null); }
  function set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  return {
    get: get, set: set,
    getSettings: function () { return get('settings'); },
    setSettings: function (s) { set('settings', s); },
    getApiKeys: function () { return get('apiKeys'); },
    setApiKeys: function (k) { set('apiKeys', k); },
    getConversationsMeta: function () { return get('conversations'); },
    setConversationsMeta: function (m) { set('conversations', m); },
    getActiveId: function () { return get('activeId'); },
    setActiveId: function (id) { set('activeId', id); },
  };
})();
