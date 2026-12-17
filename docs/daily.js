/* 每日一籤・梅花易數・時間起卦（傳統正宗算法）
   年支序＋農曆月＋農曆日 → 上卦；加時支 → 下卦與動爻
   萬年曆核心：lunar-javascript（6tail） */
(function () {
  'use strict';

  var TRIGRAMS = ['乾', '兌', '離', '震', '巽', '坎', '艮', '坤']; // 先天數 1-8
  var TRIGRAM_BITS = [7, 6, 5, 4, 3, 2, 1, 0]; // 自下而上三爻：乾111 兌110 離101 震100 巽011 坎010 艮001 坤000
  var ELEMENTS = { '乾': '金', '兌': '金', '離': '火', '震': '木', '巽': '木', '坎': '水', '艮': '土', '坤': '土' };
  var SHENG = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var KE = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  var HEX_MATRIX = [
    ['乾為天', '澤天夬', '火天大有', '雷天大壯', '風天小畜', '水天需', '山天大畜', '地天泰'],
    ['天澤履', '兌為澤', '火澤睽', '雷澤歸妹', '風澤中孚', '水澤節', '山澤損', '地澤臨'],
    ['天火同人', '澤火革', '離為火', '雷火豐', '風火家人', '水火既濟', '山火賁', '地火明夷'],
    ['天雷无妄', '澤雷隨', '火雷噬嗑', '震為雷', '風雷益', '水雷屯', '山雷頤', '地雷復'],
    ['天風姤', '澤風大過', '火風鼎', '雷風恆', '巽為風', '水風井', '山風蠱', '地風升'],
    ['天水訟', '澤水困', '火水未濟', '雷水解', '風水渙', '坎為水', '山水蒙', '地水師'],
    ['天山遯', '澤山咸', '火山旅', '雷山小過', '風山漸', '水山蹇', '艮為山', '地山謙'],
    ['天地否', '澤地萃', '火地晉', '雷地豫', '風地觀', '水地比', '山地剝', '坤為地']
  ];
  var LINE_POS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
  var WATCH = {
    0: { k: '足下與出行', t: '出行' }, 1: { k: '飲食與作息', t: '飲食' }, 2: { k: '口舌與同儕', t: '口舌' },
    3: { k: '門戶與上司', t: '文書' }, 4: { k: '道路與貴人', t: '貴人' }, 5: { k: '天象與長輩', t: '健康' }
  };
  var STEM_ELEM = { '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水' };
  var MASTER_HINT = {
    '木': '木日主的你，今日利學習與開拓，見好就收，別把力氣花在爭辯上。',
    '火': '火日主的你，今日氣場外放，適合表達與曝光，但水來克火，情緒先降溫再做決定。',
    '土': '土日主的你，今日宜守成與整合，把散落的資源收攏，比開新戰場更有利。',
    '金': '金日主的你，今日果斷有利，該砍則砍，但記得給人留台階，就是給自己留財路。',
    '水': '水日主的你，今日思緒流動，利談判與創意，但水多易氾，承諾要說得比腦子慢半拍。'
  };
  var VERDICT = {
    sheng: '用卦生體・大吉：外在環境來成就你，今日宜進取，所求多順遂。',
    bihe: '體用比和・吉：天地同氣，志同道合，今日所謀易成，適合開啟新事。',
    tisheng: '體生用・小耗：你付出多於回收，今日宜佈局不宜收割，付出會在別日回到你身上。',
    tike: '體剋用・吉中帶遲：事可成但費力，今日宜堅持，成果落在後頭。',
    yongke: '用剋體・宜守：環境對你不利，今日守成為上，重大決定緩一日再說。'
  };

  function bitsToTrigramIdx(bits) {
    for (var i = 0; i < 8; i++) if (TRIGRAM_BITS[i] === bits) return i;
    return 7;
  }
  function hexName(upIdx, lowIdx) { return HEX_MATRIX[upIdx][lowIdx]; }
  function relation(useE, tiE) {
    if (useE === tiE) return 'bihe';
    if (SHENG[useE] === tiE) return 'sheng';
    if (SHENG[tiE] === useE) return 'tisheng';
    if (KE[tiE] === useE) return 'tike';
    if (KE[useE] === tiE) return 'yongke';
    return 'bihe';
  }

  function cast(now) {
    var L = Lunar ? Lunar.fromDate(now) : null;
    if (!L) return null;
    var solar = Solar.fromDate(now);
    var yBranch = L.getYearGZ().getBranch();   // 0=子
    var mNum = Math.abs(L.getMonth());
    var dNum = L.getDay();
    var hBranch = Math.floor(((now.getHours() + 1) % 24) / 2) % 12;
    var yN = yBranch + 1, hN = hBranch + 1;

    var upN = (yN + mNum + dNum) % 8; if (upN === 0) upN = 8;
    var lowN = (yN + mNum + dNum + hN) % 8; if (lowN === 0) lowN = 8;
    var move = (yN + mNum + dNum + hN) % 6; if (move === 0) move = 6;

    var upIdx = upN - 1, lowIdx = lowN - 1;
    var hex = hexName(upIdx, lowIdx);

    var bits = (TRIGRAM_BITS[upIdx] << 3) | TRIGRAM_BITS[lowIdx];
    var changed = bits ^ (1 << (move - 1));
    var cup = bitsToTrigramIdx(changed >> 3), clow = bitsToTrigramIdx(changed & 7);
    var hex2 = hexName(cup, clow);

    var tiIsUpper = move <= 3; // 動爻在下卦→上卦為體；動在上→下卦為體
    var ti = tiIsUpper ? TRIGRAMS[upIdx] : TRIGRAMS[lowIdx];
    var yong = tiIsUpper ? TRIGRAMS[lowIdx] : TRIGRAMS[upIdx];
    var rel = relation(ELEMENTS[yong], ELEMENTS[ti]);

    return {
      hex: hex, hex2: hex2, move: move, movePos: LINE_POS[move - 1],
      up: TRIGRAMS[upIdx], low: TRIGRAMS[lowIdx], up2: TRIGRAMS[cup], low2: TRIGRAMS[clow],
      ti: ti, yong: yong, rel: rel,
      gzY: L.getYearInGanZhi(), gzD: L.getDayInGanZhi(),
      lunarTxt: '農曆' + L.getMonthInChinese() + '月' + L.getDayInChinese(),
      solarTxt: solar.toYmd(),
      hourTxt: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][hBranch] + '時'
    };
  }

  /* ---------- UI ---------- */
  var drawBtn = document.getElementById('d-draw');
  if (!drawBtn) return;
  var idleEl = document.getElementById('daily-idle');
  var resEl = document.getElementById('daily-result');

  function todayStr(d) { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

  function draw() {
    var r = cast(new Date());
    if (!r) { alert('曆法核心載入中，請稍候再抽'); return; }
    idleEl.hidden = true;
    resEl.hidden = false;
    document.getElementById('d-name').textContent = r.hex + ' → ' + r.hex2;
    document.getElementById('d-sub').textContent = r.solarTxt + '・' + r.lunarTxt + '・' + r.hourTxt + '起卦・' + r.gzY + '年 ' + r.gzD + '日・動在' + r.movePos;
    document.getElementById('d-lines').innerHTML = '';
    (function () {
      var upMap = { '乾': [1, 1, 1], '兌': [1, 1, 0], '離': [1, 0, 1], '震': [1, 0, 0], '巽': [0, 1, 1], '坎': [0, 1, 0], '艮': [0, 0, 1], '坤': [0, 0, 0] };
      var lowMap = upMap;
      var seq = upMap[r.up].concat(lowMap[r.low]);
      var html = '';
      for (var i = 0; i < 6; i++) {
        var on = seq[i] === 1;
        var isMove = (i + 1 === r.move);
        html += '<span class="dline' + (on ? ' yang' : ' yin') + (isMove ? ' move' : '') + '">' + (on ? '━━━━━' : '━━━ ━━━') + '</span>';
      }
      document.getElementById('d-lines').innerHTML = html;
    })();
    var w = WATCH[r.move - 1];
    document.getElementById('d-text').textContent = VERDICT[r.rel] + '（體卦「' + r.ti + '」' + ELEMENTS[r.ti] + '・用卦「' + r.yong + '」' + ELEMENTS[r.yong] + '，動在' + r.movePos + '，之卦「' + r.hex2 + '」。）';
    document.getElementById('d-watch').textContent = '【今日留意・' + w.k + '】明日回訪：應了嗎？';

    var master = '';
    var birth = null;
    try { birth = localStorage.getItem('ak_birth'); } catch (e) {}
    if (birth) {
      try {
        var b = JSON.parse(birth);
        var bl = Lunar ? Lunar.fromDate(new Date(b.y, b.m - 1, b.d)) : null;
        if (bl) {
          var stem = bl.getDayGZ().getGan();
          var el = STEM_ELEM[stem];
          master = '「' + stem + el + '日主」的你：' + (MASTER_HINT[el] || '');
        }
      } catch (e) {}
    }
    if (!master) master = '留下你的生辰（下方命盤占卜），此籤將記得你的日主，給你更貼身的提示。';
    document.getElementById('d-master').textContent = master;

    try {
      localStorage.setItem('ak_daily', JSON.stringify({ date: todayStr(new Date()), hex: r.hex, hex2: r.hex2, watch: w.t, answered: false }));
    } catch (e) {}
  }
  drawBtn.addEventListener('click', draw);

  /* 次日應驗回訪 */
  (function revisit() {
    var box = document.getElementById('daily-revisit');
    if (!box) return;
    var rec = null;
    try { rec = JSON.parse(localStorage.getItem('ak_daily') || 'null'); } catch (e) {}
    if (!rec || rec.answered) return;
    var y = new Date(); y.setDate(y.getDate() - 1);
    if (rec.date !== todayStr(y)) return;
    box.hidden = false;
    box.innerHTML = '<span class="daily-revisit-q">昨日「' + rec.hex + '」提醒留意【' + rec.watch + '】——應了嗎？</span>' +
      '<button class="daily-revisit-b" data-hit="1">應了 ✦</button><button class="daily-revisit-b" data-hit="0">還沒</button>';
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('.daily-revisit-b');
      if (!b) return;
      var hit = b.dataset.hit === '1';
      rec.answered = true;
      try { localStorage.setItem('ak_daily', JSON.stringify(rec)); } catch (e) {}
      box.innerHTML = '<span class="daily-revisit-q">收到，已記入應驗檔案——籤會越抽越準。✦</span>';
      var VID = null;
      try { VID = localStorage.getItem('ak_vid'); } catch (e) {}
      fetch('https://ntfy.sh/akasha-eye-inbox-x7k9p2d4', {
        method: 'POST',
        body: JSON.stringify({ type: 'verify', hit: hit, hex: rec.hex, hex2: rec.hex2, watch: rec.watch, v: VID, t: Date.now() }),
      }).catch(function () {});
    });
  })();
})();
