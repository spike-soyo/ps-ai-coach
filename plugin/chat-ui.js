/* ==========================================================================
   PS AI Coach v2 — chat-ui.js   (all events via addEventListener, per UXP spec)
   ========================================================================== */
var ChatUI = (function () {
  var _cb = {}, _active = null, _models = [], _convs = [], _img = null;

  // DOM refs (set in init)
  var $mp, $attach, $attachImg, $attachLabel, $ctxTxt, $ctxDot, $chat, $msgList, $empty, $quick, $typing;
  var $ta, $send, $charN, $chkCtx, $drawer, $convList, $cmenu;
  var $setBg, $setModel, $setServer, $apiGrid;

  // ═══════════════════════════════════════════════════════════════════════════
  // INIT — called by app.js after DOM is ready
  // ═══════════════════════════════════════════════════════════════════════════
  function init(cb) {
    _cb = cb || {};

    // Cache every element we need (traps prevent stale nulls)
    $mp       = document.getElementById('model-picker');
    $attach   = document.getElementById('attach-bar');
    $attachImg= document.getElementById('attach-img');
    $attachLabel= document.getElementById('attach-label');
    $ctxTxt   = document.getElementById('ctx-text');
    $ctxDot   = document.getElementById('ctx-dot');
    $chat     = document.getElementById('chat');
    $msgList  = document.getElementById('msg-list');
    $empty    = document.getElementById('empty');
    $quick    = document.getElementById('quick-chips');
    $typing   = document.getElementById('typing');
    $ta       = document.getElementById('ta');
    $send     = document.getElementById('btn-send');
    $charN    = document.getElementById('char-n');
    $chkCtx   = document.getElementById('chk-context');
    $drawer   = document.getElementById('drawer');
    $convList = document.getElementById('conv-list');
    $cmenu    = document.getElementById('cmenu');
    $setBg    = document.getElementById('settings-bg');
    $setModel = document.getElementById('set-model');
    $setServer= document.getElementById('set-server');
    $apiGrid  = document.getElementById('api-key-grid');

    _wire();
    _buildQuickPrompts();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // WIRE — all addEventListener calls (NO inline onclick in HTML)
  // ═══════════════════════════════════════════════════════════════════════════
  function _wire() {
    // Send
    $send.addEventListener('click', _trySend);
    $ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _trySend(); }
    });
    $ta.addEventListener('input', function () { var l = $ta.value.length; $charN.textContent = l + '/10000'; $send.disabled = l === 0; });

    // New chat
    document.getElementById('btn-new').addEventListener('click', function () { if (_cb.newConv) _cb.newConv(); });

    // Model change
    $mp.addEventListener('change', function () { if (_cb.modelChange) _cb.modelChange($mp.value); });

    // Settings — open
    document.getElementById('btn-settings').addEventListener('click', function () {
      $setBg.classList.remove('hidden');
    });
    // Settings — close/cancel/save
    document.getElementById('btn-close-settings').addEventListener('click', function () { $setBg.classList.add('hidden'); });
    document.getElementById('btn-cancel-settings').addEventListener('click', function () { $setBg.classList.add('hidden'); });
    document.getElementById('btn-save-settings').addEventListener('click', function () {
      var keys = {};
      var rows = $apiGrid.querySelectorAll('.api-row');
      for (var i = 0; i < rows.length; i++) {
        var p = rows[i].dataset.provider;
        var inp = rows[i].querySelector('input');
        if (p && inp) keys[p] = inp.value.trim();
      }
      if (_cb.saveSettings) _cb.saveSettings({ model: $setModel.value, serverUrl: $setServer.value.trim(), apiKeys: keys });
      $setBg.classList.add('hidden');
    });

    // History drawer
    document.getElementById('btn-history').addEventListener('click', function () {
      $drawer.classList.toggle('hidden');
    });
    document.getElementById('btn-close-drawer').addEventListener('click', function () { $drawer.classList.add('hidden'); });

    // Capture
    document.getElementById('btn-capture').addEventListener('click', function () {
      if (_cb.capture) _cb.capture();
    });

    // Remove attachment
    document.getElementById('btn-remove-attach').addEventListener('click', function () { clearImage(); });

    // Context menu delegation
    $cmenu.addEventListener('click', function (e) {
      var a = e.target.dataset.a; var id = $cmenu.dataset.cid;
      $cmenu.classList.add('hidden');
      if (!id) return;
      if (a === 'rename') _showRename(id);
      if (a === 'export') { if (_cb.exportConv) _cb.exportConv(id); }
      if (a === 'delete') { if (confirm('删除此对话？') && _cb.deleteConv) _cb.deleteConv(id); }
    });
    document.addEventListener('click', function (e) {
      if ($cmenu && !$cmenu.contains(e.target)) $cmenu.classList.add('hidden');
    });
  }

  function _trySend() { var t = $ta.value.trim(); if (t && _cb.send) _cb.send(t); }

  // ═══════════════════════════════════════════════════════════════════════════
  // QUICK PROMPTS
  // ═══════════════════════════════════════════════════════════════════════════
  function _buildQuickPrompts() {
    var P = [
      { e:'🎨', t:'如何调出电影感色调？' }, { e:'✨', t:'怎么让皮肤更自然？' },
      { e:'🖼', t:'如何添加柔光效果？' }, { e:'🔧', t:'怎样去除水印？' },
      { e:'📐', t:'曲线调色怎么用？' }, { e:'🪄', t:'景深虚化怎么做？' },
      { e:'✂️', t:'怎么抠发丝边缘？' }, { e:'🌈', t:'白天P成夜景？' },
    ];
    $quick.innerHTML = '';
    for (var i = 0; i < P.length; i++) {
      (function (p) {
        var btn = document.createElement('button');
        btn.className = 'chip'; btn.textContent = p.e + ' ' + p.t;
        btn.addEventListener('click', function () { if (_cb.send) _cb.send(p.t); });
        $quick.appendChild(btn);
      })(P[i]);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════════════════════

  // Models
  function setModels(models, cur) { _models = models || []; cur = cur || 'deepseek-v4-pro'; $mp.innerHTML = ''; for (var i=0;i<_models.length;i++) { var m=_models[i]; var o=document.createElement('option'); o.value=m.id; o.textContent=m.providerName+' · '+m.name+(m.vision?' 👁':''); if (m.id===cur) o.selected=true; $mp.appendChild(o); } $setModel.innerHTML=''; for (var j=0;j<_models.length;j++) { var m2=_models[j]; var o2=document.createElement('option'); o2.value=m2.id; o2.textContent=m2.providerName+' — '+m2.name+(m2.vision?' (vision)':''); if (m2.id===cur) o2.selected=true; $setModel.appendChild(o2); } }
  function getModel() { return $mp.value; }

  // Messages
  function addMsg(role, content, err) { var d=document.createElement('div'); d.className='msg '+(role==='user'?'you':'ai')+(err?' err':''); var b=document.createElement('div'); b.className='bub'; if (role==='assistant') b.innerHTML=md(content); else b.textContent=content; var f=document.createElement('div'); f.className='msg-foot'; var n=new Date(); f.innerHTML='<span>'+pad(n.getHours())+':'+pad(n.getMinutes())+'</span>'; if (role==='assistant') { var a=document.createElement('span'); a.className='msg-act'; a.innerHTML='<button class="act-btn">📋 复制</button>'; f.appendChild(a); } d.appendChild(b); d.appendChild(f); $msgList.appendChild(d); }
  function clearMsgs() { $msgList.innerHTML = ''; }
  function removeLastAi() { var ms=$msgList.querySelectorAll('.msg.ai'); if (ms.length) ms[ms.length-1].remove(); }
  function showTyping() { $typing.classList.remove('hidden'); }
  function hideTyping() { $typing.classList.add('hidden'); }
  function showEmpty() { $empty.style.display=''; }
  function hideEmpty() { $empty.style.display='none'; }
  function scrollEnd() { $chat.scrollTop=$chat.scrollHeight; }

  // Status
  function setDocInfo(t) { $ctxTxt.textContent=t||''; }
  function setConn(ok) { $ctxDot.className='dot'+(ok===true?' ok':ok==='warn'?' warn':''); }

  // Input
  function clearInput() { $ta.value=''; $charN.textContent='0/10000'; $send.disabled=true; }
  function focusInput() { $ta.focus(); }
  function getCtxToggle() { return $chkCtx.checked; }

  // Conversations
  function renderConvs(convs) { _convs=convs||[]; $convList.innerHTML=''; for (var i=0;i<_convs.length;i++) { (function(c){ var r=document.createElement('div'); r.className='conv-row'+(c.id===_active?' sel':''); r.innerHTML='<span class="ct">'+esc(c.title||'Untitled')+'</span><span class="cn">'+(c.messageCount||0)+'</span><button class="cmore" data-cid="'+c.id+'">⋯</button>'; r.querySelector('.ct').addEventListener('click',function(){ if(_cb.switchConv) _cb.switchConv(c.id); }); r.querySelector('.cmore').addEventListener('click',function(e){ e.stopPropagation(); _showCmenu(e,c.id); }); $convList.appendChild(r); })(_convs[i]); } }
  function setActive(id) { _active=id; renderConvs(_convs); }
  function _showCmenu(e,id) { $cmenu.classList.remove('hidden'); $cmenu.style.left=e.clientX+'px'; $cmenu.style.top=e.clientY+'px'; $cmenu.dataset.cid=id; }
  function _showRename(id) { var n=prompt('新名称:'); if (n&&n.trim()&&_cb.renameConv) _cb.renameConv(id,n.trim()); }

  // Image
  function setImage(b64,label) { _img=b64; $attach.classList.remove('hidden'); $attachImg.src=b64; $attachLabel.textContent=label||'截图'; }
  function clearImage() { _img=null; $attach.classList.add('hidden'); }
  function getImage() { return _img; }

  // Settings form
  function populateSettings(settings, apiKeys) { $setServer.value=settings.serverUrl||'http://127.0.0.1:31888'; var providers=['deepseek','openai','anthropic','moonshot','zhipu','qwen','gemini']; var names={deepseek:'DeepSeek',openai:'OpenAI',anthropic:'Anthropic',moonshot:'Kimi',zhipu:'GLM',qwen:'Qwen',gemini:'Gemini'}; $apiGrid.innerHTML=''; for (var i=0;i<providers.length;i++) { var p=providers[i]; var row=document.createElement('div'); row.className='api-row'; row.dataset.provider=p; row.innerHTML='<span>'+names[p]+'</span><input type="password" placeholder="(from .env)" value="'+esc((apiKeys&&apiKeys[p])||'')+'"/>'; $apiGrid.appendChild(row); } }

  // Helpers
  function esc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function pad(n) { return n<10?'0'+n:''+n; }

  // Markdown
  function md(text) { if (!text) return ''; var h=text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); var cb=[]; h=h.replace(/```(\w*)\s*\n([\s\S]*?)```/g,function(_,lang,code){var i=cb.length;cb.push(code.replace(/\n$/,''));return'%%B'+i+'%%';}); h=h.replace(/`([^`\n]+?)`/g,'<code>$1</code>'); h=h.replace(/\*\*([^*\n]+?)\*\*/g,'<strong>$1</strong>'); h=h.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g,'<em>$1</em>'); h=h.replace(/^#### (.+)$/gm,'<h4>$1</h4>'); h=h.replace(/^### (.+)$/gm,'<h3>$1</h3>'); h=h.replace(/^## (.+)$/gm,'<h2>$1</h2>'); h=h.replace(/^# (.+)$/gm,'<h1>$1</h1>'); h=h.replace(/^(---|\*\*\*|___)\s*$/gm,'<hr>'); h=h.replace(/^&gt; (.+)$/gm,'<blockquote>$1</blockquote>'); h=h.replace(/<\/blockquote>\n<blockquote>/g,'\n'); h=h.replace(/^[\-\*] (.+)$/gm,'<li>$1</li>'); h=h.replace(/((?:<li>.*<\/li>\n?)+)/g,function(m){return'<ul>'+m+'</ul>';}); h=h.replace(/^\d+\. (.+)$/gm,'<li>$1</li>'); h=h.replace(/((?:<li>.*<\/li>\n?)+)/g,function(m){if(/^<(ul|ol)/.test(m))return m;return'<ol>'+m+'</ol>';}); var ps=h.split(/\n\n+/); h=ps.map(function(b){b=b.trim();if(!b)return'';if(/^<(h[1-4]|ul|ol|pre|blockquote|hr|li)/.test(b))return b;return'<p>'+b.replace(/\n/g,'<br>')+'</p>';}).join('\n'); h=h.replace(/%%B(\d+)%%/g,function(_,i){var c=cb[parseInt(i)]||'';return'<pre><code>'+esc(c)+'</code></pre>';}); h=h.replace(/(https?:\/\/[^\s<>\[\]"]+)/g,'<a href="$1" target="_blank">$1</a>'); return h; }

  return {
    init:init,
    setModels:setModels, getModel:getModel,
    addMsg:addMsg, clearMsgs:clearMsgs, removeLastAi:removeLastAi,
    showTyping:showTyping, hideTyping:hideTyping,
    showEmpty:showEmpty, hideEmpty:hideEmpty, scrollEnd:scrollEnd,
    setDocInfo:setDocInfo, setConn:setConn,
    clearInput:clearInput, focusInput:focusInput, getCtxToggle:getCtxToggle,
    renderConvs:renderConvs, setActive:setActive,
    setImage:setImage, clearImage:clearImage, getImage:getImage,
    populateSettings:populateSettings,
  };
})();
