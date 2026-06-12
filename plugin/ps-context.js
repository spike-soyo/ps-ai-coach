/* ==========================================================================
   PS AI Coach v2 — ps-context.js
   ========================================================================== */
var PsContext = (function () {
  var MAX = 20;
  function _app() { try { return require('photoshop').app; } catch (_) { return null; } }

  function getContext() {
    var a = _app(); if (!a) return null;
    var d; try { d = a.activeDocument; } catch (_) { return null; }
    if (!d) return null;
    var c = {};
    try { c.fileName = d.name || 'Untitled'; } catch (_) { c.fileName = 'Untitled'; }
    try { c.width = Math.round(d.width); } catch (_) { c.width = 0; }
    try { c.height = Math.round(d.height); } catch (_) { c.height = 0; }
    try { c.resolution = Math.round(d.resolution); } catch (_) { c.resolution = 72; }
    try { c.colorMode = d.mode || 'unknown'; } catch (_) { c.colorMode = 'unknown'; }
    try { c.bitsPerChannel = d.bitsPerChannel || 8; } catch (_) { c.bitsPerChannel = 8; }
    try { c.hasSelection = !!d.selection; } catch (_) { c.hasSelection = false; }
    try {
      var ls = d.layers || []; c.layerCount = ls.length;
      var s = [];
      for (var i = 0; i < Math.min(ls.length, MAX); i++) {
        var l = ls[i];
        s.push({ name: l.name || '(unnamed)', kind: l.kind || 'unknown', visible: l.visible !== false, opacity: typeof l.opacity === 'number' ? Math.round(l.opacity) : 100, blendMode: l.blendMode || 'normal' });
      }
      c.layers = s;
    } catch (_) { c.layerCount = 0; c.layers = []; }
    return c;
  }

  function summary() {
    var c = getContext(); if (!c) return '无已打开文档';
    var p = []; p.push(c.fileName); p.push(c.width + '×' + c.height + 'px');
    var m = (c.colorMode || '').replace(/ColorMode|Mode/gi, ''); if (m) p.push(m);
    p.push(c.layerCount + ' layers'); if (c.hasSelection) p.push('✐ selection');
    return p.join(' · ');
  }

  // Image capture — thumbnail of current doc
  async function captureThumbnail(maxW) {
    maxW = maxW || 1024;
    try {
      var ps = require('photoshop');
      var imaging = ps.imaging;
      var core = ps.core;
      var doc = ps.app.activeDocument;
      if (!doc) return null;

      var pixels = await core.executeAsModal(function () {
        return imaging.getPixels({
          documentID: doc.id,
          targetSize: { width: maxW },
          componentSize: 8,
          applyAlpha: true,
          colorProfile: 'sRGB IEC61966-2.1',
        });
      }, { commandName: 'Capture Thumbnail' });

      var jpegData = await imaging.encodeImageData({ imageData: pixels.imageData, base64: true });
      pixels.imageData.dispose();
      return 'data:image/jpeg;base64,' + jpegData;
    } catch (e) {
      console.error('captureThumbnail error:', e);
      return null;
    }
  }

  return { getContext: getContext, summary: summary, captureThumbnail: captureThumbnail };
})();
