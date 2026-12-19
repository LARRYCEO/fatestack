/* 阿卡西之眼・占卜儀式 UI（與 Three.js 場景完全解耦）
   命盤表單 → 吹燈儀式 → 流年/緣份/事業 + 紫微牌陣 → 語音解讀（低沉人聲） */
(function () {
  'use strict';
  if (!window.AKASHA_ORACLE) return;
  var computeReport = window.AKASHA_ORACLE.computeReport;

  /* ---------- 1. 五段式電影開場（影片 → 心靈之問 ×5 → 靈魂檔案） ---------- */
  (function intro() {
    var ov = document.getElementById('intro-overlay');
    if (!ov) return;
    var video = document.getElementById('intro-video');
    var begin = document.getElementById('intro-begin');
    var qPanel = document.getElementById('intro-question');
    var profile = document.getElementById('intro-profile');
    var skipBtn = document.getElementById('intro-skip');
    var progress = document.getElementById('intro-progress');
    var qEyebrow = document.getElementById('intro-q-eyebrow');
    var qTitle = document.getElementById('intro-q-title');
    var qOpts = document.getElementById('intro-q-opts');
    var done = false;
    try { if (sessionStorage.getItem('ak_intro') === '1') { ov.remove(); return; } } catch (e) {}

    var EPISODES = [
      { src: 'assets/ep1.mp4', eyebrow: '第一問・敲門', q: '深夜的圖書館，只為清醒的靈魂開門。你今晚推開這扇門，是為了——', opts: ['尋找前行的方向', '療癒一道舊傷', '聽見被埋沒的自己'] },
      { src: 'assets/ep2.mp4', eyebrow: '第二問・翻頁', q: '這裡收藏著你靈魂的每一頁。此刻，你最想翻開哪一頁？', opts: ['愛與關係', '事業與天命', '我與自己的關係'] },
      { src: 'assets/ep3.mp4', eyebrow: '第三問・選路', q: '這座橋通往你的過去與未來。若只能先看清一邊，你選——', opts: ['過去的答案', '未來的可能'] },
      { src: 'assets/ep4.mp4', eyebrow: '第四問・勇氣', q: '執筆人轉身問你：面對真正的自己，你準備好了嗎？', opts: ['準備好了', '再給我一盞燈的勇氣'] },
      { src: 'assets/ep5.mp4', eyebrow: '第五問・凝視', q: '宇宙之眼已經看見你。進入之前——你希望被它怎樣對待？', opts: ['理解我', '指引我', '原諒我'] }
    ];
    var idx = 0;
    var muted = false;
    var answers = [];
    var safety = null;

    function finish() {
      if (done) return; done = true;
      clearTimeout(safety);
      try { sessionStorage.setItem('ak_intro', '1'); } catch (e) {}
      ov.classList.add('intro-fade');
      setTimeout(function () { ov.remove(); }, 1400);
      document.dispatchEvent(new CustomEvent('akasha:intro-done'));
    }

    function showPanel(el) {
      [begin, qPanel, profile].forEach(function (p) { p.hidden = (p !== el); });
      skipBtn.hidden = (el === profile);
    }

    function renderProgress() {
      progress.hidden = false;
      progress.innerHTML = EPISODES.map(function (_, i) {
        return '<span class="intro-dot' + (i < idx ? ' done' : (i === idx ? ' on' : '')) + '"></span>';
      }).join('');
    }

    function playEpisode(i) {
      idx = i;
      showPanel(null);
      renderProgress();
      var ep = EPISODES[i];
      video.muted = muted;
      video.poster = 'assets/moon_library_v1.jpg';
      video.src = ep.src;
      video.load();
      clearTimeout(safety);
      safety = setTimeout(function () { showQuestion(); }, 40000); // 影片卡住保底
      video.addEventListener('ended', showQuestion, { once: true });
      video.addEventListener('error', function () { clearTimeout(safety); showQuestion(); }, { once: true });
      var p = video.play();
      if (p && p.catch) p.catch(function () { clearTimeout(safety); showQuestion(); });
    }

    function showQuestion() {
      clearTimeout(safety);
      renderProgress();
      var ep = EPISODES[idx];
      qEyebrow.textContent = ep.eyebrow;
      qTitle.textContent = ep.q;
      qOpts.innerHTML = '';
      ep.opts.forEach(function (opt, k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'intro-opt';
        b.textContent = opt;
        b.style.setProperty('--opt-index', k);
        b.addEventListener('click', function () {
          answers[idx] = opt;
          if (idx + 1 < EPISODES.length) playEpisode(idx + 1);
          else showProfile();
        });
        qOpts.appendChild(b);
      });
      showPanel(qPanel);
    }

    /* 靈魂檔案表單 */
    var form = document.getElementById('intro-profile-form');
    var hourSel = document.getElementById('ip-hour');
    if (hourSel && window.AKASHA_ORACLE) {
      var ph = document.createElement('option');
      ph.value = ''; ph.textContent = '請選擇出生時辰'; ph.disabled = true; ph.selected = true;
      hourSel.appendChild(ph);
      window.AKASHA_ORACLE.HOURS.forEach(function (t, i) {
        var o = document.createElement('option'); o.value = i; o.textContent = t; hourSel.appendChild(o);
      });
      var unk = document.createElement('option'); unk.value = -1; unk.textContent = '時辰不確定'; hourSel.appendChild(unk);
    }
    function chipGroup(id, cb) {
      var box = document.getElementById(id);
      if (!box) return;
      box.addEventListener('click', function (ev) {
        var b = ev.target.closest('.intro-chip');
        if (!b) return;
        box.querySelectorAll('.intro-chip').forEach(function (c) { c.classList.remove('sel'); });
        b.classList.add('sel');
        box.dataset.v = b.dataset.v;
        if (cb) cb(b.dataset.v);
      });
    }
    chipGroup('ip-gender');
    chipGroup('ip-orient');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var dateV = document.getElementById('ip-date').value;
      var hour = hourSel ? parseInt(hourSel.value, 10) : -1;
    var genderSel = document.getElementById('of-gender');
    var orientSel = document.getElementById('of-orient');
    var gender = genderSel ? genderSel.value : '';
    var orient = orientSel ? orientSel.value : '';
      var gender = (document.getElementById('ip-gender').dataset.v) || '';
      var orient = (document.getElementById('ip-orient').dataset.v) || '';
      var missing = [];
      if (!dateV) missing.push('出生日期');
      if (hourSel && hourSel.value === '') missing.push('出生時間');
      if (!gender) missing.push('性別');
      if (!orient) missing.push('靈魂傾向');
      if (missing.length) {
        form.classList.add('intro-shake');
        setTimeout(function () { form.classList.remove('intro-shake'); }, 600);
        var firstEmpty = !dateV ? document.getElementById('ip-date')
          : (hourSel && hourSel.value === '') ? hourSel
          : !gender ? document.getElementById('ip-gender')
          : document.getElementById('ip-orient');
        if (firstEmpty && firstEmpty.focus) firstEmpty.focus();
        return;
      }
      var parts = dateV.split('-').map(Number);
      var profile = {
        y: parts[0], m: parts[1], d: parts[2],
        place: (document.getElementById('ip-place').value || '').trim(),
        hour: hour, gender: gender, orient: orient,
        answers: answers, savedAt: new Date().toISOString()
      };
      try {
        localStorage.setItem('akashaProfile', JSON.stringify(profile));
        localStorage.setItem('ak_birth', JSON.stringify({ y: parts[0], m: parts[1], d: parts[2] }));
      } catch (e) {}
      finish();
    });
    var later = document.getElementById('ip-later');
    if (later) later.addEventListener('click', finish);

    var enter = document.getElementById('intro-enter');
    var enterM = document.getElementById('intro-enter-muted');
    if (enter) enter.addEventListener('click', function () { muted = false; playEpisode(0); });
    if (enterM) enterM.addEventListener('click', function () { muted = true; playEpisode(0); });
    if (skipBtn) skipBtn.addEventListener('click', function () { showProfile(); });

    showPanel(begin);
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

  /* 開場靈魂檔案預填 */
  try {
    var saved = JSON.parse(localStorage.getItem('akashaProfile') || 'null');
    if (saved) {
      var dEl = document.getElementById('of-date');
      var pEl = document.getElementById('of-place');
      if (dEl && saved.y) dEl.value = saved.y + '-' + String(saved.m).padStart(2, '0') + '-' + String(saved.d).padStart(2, '0');
      if (pEl && saved.place) pEl.value = saved.place;
      if (hourSel && saved.hour !== undefined) hourSel.value = String(saved.hour);
      var gEl = document.getElementById('of-gender');
      var oEl = document.getElementById('of-orient');
      if (gEl && saved.gender) gEl.value = saved.gender;
      if (oEl && saved.orient) oEl.value = saved.orient;
    }
  } catch (e) {}

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = (document.getElementById('of-name').value || '').trim();
    var dateV = document.getElementById('of-date').value;
    var place = (document.getElementById('of-place').value || '').trim();
    var question = document.getElementById('of-question').value.trim();
    var hour = hourSel ? parseInt(hourSel.value, 10) : -1;
    if (!name || !dateV) { form.classList.add('oracle-shake'); setTimeout(function () { form.classList.remove('oracle-shake'); }, 600); return; }
    var parts = dateV.split('-').map(Number);
    current = { name: name, y: parts[0], m: parts[1], d: parts[2], place: place, hour: hour, gender: gender, orient: orient, question: question };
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
    if (current.question) {
      var questionEl = document.createElement('p');
      questionEl.className = 'oracle-question';
      questionEl.textContent = '你的提問・' + current.question;
      rBody.appendChild(questionEl);
    }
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

  /* ---------- 語音輸入 ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var voiceBtn = document.getElementById('voice-btn');
  var voiceStatus = document.getElementById('voice-status');
  var questionInput = document.getElementById('of-question');
  var voiceStatusTimer = null;
  if (!SR && voiceBtn) voiceBtn.hidden = true;
  if (SR && voiceBtn && voiceStatus && questionInput) {
    var rec = new SR();
    var listening = false;
    var voiceFailed = false;
    rec.lang = 'zh-TW';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      listening = true;
      voiceFailed = false;
      clearTimeout(voiceStatusTimer);
      voiceStatus.hidden = true;
      voiceBtn.classList.add('listening');
    };
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var text = e.results[i][0].transcript;
        if (e.results[i].isFinal) questionInput.value += text;
        else interim += text;
      }
      if (interim) {
        voiceStatus.textContent = '辨識中：' + interim;
        voiceStatus.hidden = false;
      }
    };
    rec.onerror = function (e) {
      var message = e.error;
      if (e.error === 'not-allowed') message = '麥克風權限被拒，請允許後再試';
      else if (e.error === 'no-speech') message = '沒聽到聲音，再試一次';
      else if (e.error === 'network') message = '語音服務連線失敗（iOS Safari 不支援語音輸入，建議用 Chrome）';
      voiceFailed = true;
      voiceStatus.textContent = message;
      voiceStatus.hidden = false;
      clearTimeout(voiceStatusTimer);
      voiceStatusTimer = setTimeout(function () { voiceStatus.hidden = true; }, 3000);
    };
    rec.onend = function () {
      listening = false;
      voiceBtn.classList.remove('listening');
      if (!voiceFailed) voiceStatus.hidden = true;
    };
    voiceBtn.addEventListener('click', function () {
      if (listening) { rec.stop(); return; }
      try { rec.start(); } catch (e) {}
    });
  }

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
