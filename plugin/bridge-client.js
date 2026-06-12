/* ==========================================================================
   PS AI Coach v2 — bridge-client.js (XHR, adds screenshot send)
   ========================================================================== */
var BridgeClient = (function () {
  var S = 'http://127.0.0.1:31888';
  function setUrl(u) { S = u.replace(/\/+$/, ''); }
  function _xhr(method, path, body) {
    return new Promise(function (ok, fail) {
      var x = new XMLHttpRequest();
      x.open(method, S + path, true);
      x.setRequestHeader('Content-Type', 'application/json');
      x.timeout = 120000;
      x.onload = function () {
        var t = x.responseText || '', d = {};
        if (t.trim()) try { d = JSON.parse(t); } catch (_) { d = { error: t }; }
        if (x.status >= 200 && x.status < 300) ok(d); else fail(new Error((d && d.error) || ('HTTP ' + x.status)));
      };
      x.onerror = function () { fail(new Error('无法连接桥接服务。请运行 start.cmd 启动。')); };
      x.ontimeout = function () { fail(new Error('请求超时。')); };
      try { if (body) x.send(JSON.stringify(body)); else x.send(); } catch (e) { fail(new Error('网络请求失败。')); }
    });
  }
  return {
    setUrl: setUrl,
    health: function () { return _xhr('GET', '/health', null); },
    models: function () { return _xhr('GET', '/models', null); },
    chat: function (convId, msg, ctx, imgB64, apiKey, model) {
      var b = { conversationId: convId || null, message: msg };
      if (ctx) b.docContext = ctx;
      if (imgB64) b.imageBase64 = imgB64;
      if (apiKey) b.apiKey = apiKey;
      if (model) b.model = model;
      return _xhr('POST', '/chat', b);
    },
    convs: function () { return _xhr('GET', '/conversations', null); },
    getConv: function (id) { return _xhr('GET', '/conversations/' + encodeURIComponent(id), null); },
    rename: function (id, t) { return _xhr('PATCH', '/conversations/' + encodeURIComponent(id), { title: t }); },
    delConv: function (id) { return _xhr('DELETE', '/conversations/' + encodeURIComponent(id), null); },
  };
})();
