/* 阿卡西之眼・占卜儀式 UI（與 Three.js 場景完全解耦）
   命盤表單 → 吹燈儀式 → 流年/緣份/事業 + 紫微牌陣 → 語音解讀（低沉人聲） */
(function () {
  'use strict';
  if (!window.AKASHA_ORACLE) return;
  var computeReport = window.AKASHA_ORACLE.computeReport;

  /* ---------- 1. 開場電影（intro-a → intro-b → 片名卡） ---------- */
  (function intro() {
    var ov = document.getElementById('intro-overlay');
    if (!ov) return;
    var va = document.getElementById('intro-a');
    var vb = document.getElementById('intro-b');
    var card = document.getElementById('intro-card');
    var skip = document.getElementById('intro-skip');
    var muteBtn = document.getElementById('intro-mute');
    var done = false;
    try { if (sessionStorage.getItem('ak_intro') === '1') { ov.remove(); return; } } catch (e) {}

    function finish() {
      if (done) return; done = true;
      try { sessionStorage.setItem('ak_intro', '1'); } catch (e) {}
      ov.classList.add('intro-fade');
      setTimeout(function () { ov.remove(); }, 1400);
      document.dispatchEvent(new CustomEvent('akasha:intro-done'));
    }
    function failSafe() { setTimeout(finish, 2500); }

    if (muteBtn) muteBtn.addEventListener('click', function () {
      [va, vb].forEach(function (v) { if (v) v.muted = !v.muted; });
      muteBtn.textContent = (va && va.muted) ? '🔇' : '🔊';
    });
    if (skip) skip.addEventListener('click', finish);

    var seq = [va, vb].filter(Boolean);
    if (!seq.length) { failSafe(); return; }
    var i = 0;
    function next() {
      if (i >= seq.length) {
        if (card) { card.classList.add('intro-card-show'); setTimeout(finish, 2100); }
        else finish();
        return;
      }
      seq.forEach(function (v) { v.hidden = true; });
      var v = seq[i++];
      v.hidden = false;
      v.load();
      v.addEventListener('ended', next, { once: true });
      v.addEventListener('error', function () { next(); }, { once: true });
      var p = v.play(); if (p && p.catch) p.catch(function () { setTimeout(next, 1500); });
    }
    next();
    failSafe();
  })();

  /* ---------- 2. 占卜流程 ---------- */
  var form = document.getElementById('oracle-form');
  if (!form) return;
  var ritual = document.getElementById('ritual-overlay');
  var result = document.getElementById('oracle-result');
  var rHead = document.getElementById('r-head');
  var rBody = document.getElementById('r-body');
  var rCards = document.getElementById('r-cards');
  var rGuide = document.getElementById('r-guide');
  var speakBtn = document.getElementById('r-speak');
  var stopBtn = document.getElementById('r-stop');
  var humanBtn = document.getElementById('r-human-voice');
  var humanStatus = document.getElementById('r-human-status');

  var hourSel = document.getElementById('of-hour');
  if (hourSel) {
    window.AKASHA_ORACLE.HOURS.forEach(function (t, i) {
      var o = document.createElement('option'); o.value = i; o.textContent = t; hourSel.appendChild(o);
    });
    var unk = document.createElement('option'); unk.value = -1; unk.textContent = '時辰未知'; unk.selected = true; hourSel.appendChild(unk);
  }

  var current = null;

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = (document.getElementById('of-name').value || '').trim();
    var dateV = document.getElementById('of-date').value;
    var place = (document.getElementById('of-place').value || '').trim();
    var hour = hourSel ? parseInt(hourSel.value, 10) : -1;
    if (!name || !dateV) { form.classList.add('oracle-shake'); setTimeout(function () { form.classList.remove('oracle-shake'); }, 600); return; }
    var parts = dateV.split('-').map(Number);
    current = { name: name, y: parts[0], m: parts[1], d: parts[2], place: place, hour: hour };
    try { localStorage.setItem('ak_birth', JSON.stringify({ y: parts[0], m: parts[1], d: parts[2] })); } catch (e) {}
    startRitual();
  });

  /* 吹燈儀式 */
  var flames = [];
  function startRitual() {
    ritual.hidden = false;
    ritual.classList.add('ritual-show');
    var holder = document.getElementById('ritual-candles');
    holder.innerHTML = '';
    flames = [];
    for (var i = 0; i < 7; i++) {
      var c = document.createElement('div');
      c.className = 'ritual-candle';
      c.innerHTML = '<span class="ritual-flame"></span><span class="ritual-body"></span>';
      holder.appendChild(c);
      flames.push({ el: c, flame: c.querySelector('.ritual-flame'), out: false });
      (function (f) { c.addEventListener('click', function () { extinguish(f); }); })(flames[i]);
    }
    var hint = document.getElementById('ritual-hint');
    hint.textContent = '對著螢幕輕吹一口氣，或逐盞黸熄七燈';
    initMic();
  }

  var audioCtx = null, micStream = null;
  function initMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { noMic(); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      micStream = s;
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var src = audioCtx.createMediaStreamSource(s);
      var an = audioCtx.createAnalyser(); an.fftSize = 512;
      src.connect(an);
      var buf = new Uint8Array(an.fftSize);
      var lastBlow = 0;
      (function loop() {
        if (!ritual || ritual.hidden) return;
        an.getByteTimeDomainData(buf);
        var sum = 0;
        for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
        var rms = Math.sqrt(sum / buf.length);
        var now = Date.now();
        if (rms > 0.16 && now - lastBlow > 450) {
          lastBlow = now;
          var alive = flames.filter(function (f) { return !f.out; });
          extinguish(alive[0]);
          if (alive.length <= 1) setTimeout(finishRitual, 900);
        }
        requestAnimationFrame(loop);
      })();
    }).catch(noMic);
    function noMic() { var h = document.getElementById('ritual-hint'); if (h) h.textContent = '麥克風未授權——請用手輕點七盞燈'; }
  }

  function extinguish(f) {
    if (!f || f.out) return;
    f.out = true;
    f.el.classList.add('out');
  }

  document.getElementById('ritual-skip').addEventListener('click', finishRitual);

  function finishRitual() {
    flames.forEach(function (f) { if (!f.out) extinguish(f); });
    setTimeout(function () {
      ritual.classList.add('ritual-fade');
      setTimeout(function () {
        ritual.hidden = true;
        ritual.classList.remove('ritual-show', 'ritual-fade');
        if (micStream) micStream.getTracks().forEach(function (t) { t.stop(); });
        if (audioCtx) audioCtx.close().catch(function () {});
        revealResult();
      }, 1200);
    }, 700);
  }

  function revealResult() {
    var rep = computeReport(current);
    window.__ak_report = rep;
    rHead.textContent = rep.head;
    rBody.innerHTML = '';
    [rep.liunian, rep.love, rep.career].forEach(function (txt) {
      var p = document.createElement('p');
      p.textContent = txt;
      rBody.appendChild(p);
    });
    rCards.innerHTML = '';
    var pos = ['現況', '轉機', '指引'];
    rep.cards.forEach(function (c, i) {
      var d = document.createElement('div');
      d.className = 'oracle-card';
      d.style.animationDelay = (i * 0.25) + 's';
      d.innerHTML = '<div class="oracle-card-pos">' + pos[i] + '</div><div class="oracle-card-name">' + c.n + '</div><div class="oracle-card-ep">' + c.e + '</div><div class="oracle-card-mean">' + c.m + '</div><div class="oracle-card-adv">✦ ' + c.a + '</div>';
      rCards.appendChild(d);
    });
    rGuide.textContent = rep.guide;
    result.hidden = false;
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () { speak(rep.tts); }, 900);
    if (humanStatus) humanStatus.textContent = '';
  }

  /* ---------- 3. 語音解讀（低沉人聲） ---------- */
  var VOICES = [];
  function loadVoices() { VOICES = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice() {
    var zh = VOICES.filter(function (v) { return /^zh/i.test(v.lang); });
    var tw = zh.filter(function (v) { return /TW/i.test(v.lang); });
    var pool = tw.length ? tw : zh;
    var male = pool.filter(function (v) { return /男|male|Han|Sinji|Kang|Li-mu|Zhiwei|Daniel|Google 粤語/i.test(v.name); });
    return male[0] || pool[0] || null;
  }
  function speak(text) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    var v = pickVoice();
    if (v) u.voice = v;
    u.lang = (v && v.lang) || 'zh-TW';
    u.pitch = 0.72;   /* 低沉 */
    u.rate = 0.92;    /* 沉穩 */
    u.volume = 1;
    speechSynthesis.speak(u);
  }
  function stopSpeak() { if (window.speechSynthesis) speechSynthesis.cancel(); }
  if (speakBtn) speakBtn.addEventListener('click', function () { if (window.__ak_report) speak(window.__ak_report.tts); });
  if (stopBtn) stopBtn.addEventListener('click', stopSpeak);

  /* 真人級語音：透過 ntfy 中繼呼叫站方 TTS（約一分鐘） */
  if (humanBtn) humanBtn.addEventListener('click', function () {
    if (!current) return;
    if (humanStatus) humanStatus.textContent = '召喚語音執筆人中…（約一分鐘，完成後自動播放）';
    var VID = null;
    try { VID = localStorage.getItem('ak_vid'); } catch (e) {}
    fetch('https://ntfy.sh/akasha-eye-inbox-x7k9p2d4', {
      method: 'POST',
      body: JSON.stringify({ type: 'tts', v: VID, n: current.name, y: current.y, m: current.m, d: current.d, p: current.place, h: current.hour, t: Date.now() }),
    }).catch(function () { if (humanStatus) humanStatus.textContent = '召喚失敗，請稍後再試'; });
    var tried = 0;
    var iv = setInterval(function () {
      fetch('https://ntfy.sh/akasha-eye-reply-' + VID + '/json?poll=1&since=all')
        .then(function (r) { return r.text(); })
        .then(function (txt) {
          txt.split('\n').forEach(function (line) {
            if (!line.trim()) return;
            try {
              var j = JSON.parse(line);
              var d = j.message && JSON.parse(j.message);
              if (d && d.audio) {
                clearInterval(iv);
                if (humanStatus) humanStatus.textContent = '語音解讀已送達 ✦';
                var a = new Audio(d.audio);
                a.play().catch(function () { if (humanStatus) humanStatus.textContent = '已備妥，請點「聆聽語音解讀」'; });
              }
            } catch (e) {}
          });
        }).catch(function () {});
      if (++tried > 40) { clearInterval(iv); if (humanStatus) humanStatus.textContent = '逾時未回，請稍後再試或改用本機語音'; }
    }, 8000);
    humanBtn.dataset.poll = iv;
  });
})();
