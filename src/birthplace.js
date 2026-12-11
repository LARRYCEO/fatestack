// birthplace.js — 出生時間模型：時區 → UTC 瞬間 → 北京民用時 + 三學派時辰
// 依據 docs/timezone-model.md。零額外依賴；真太陽時委託 stem-branch 的
// wallClockToSolarTime（VSOP87D 均差 + 歷史 DST，Meeus 級精度）。

import { wallClockToSolarTime } from '@4n6h4x0r/stem-branch';

export const REGIONS = [
  { id: 'TW',   label: '台灣',     iana: 'Asia/Taipei',      lon: 121.5 },
  { id: 'HK',   label: '香港',     iana: 'Asia/Hong_Kong',   lon: 114.2 },
  { id: 'CN',   label: '中國大陸', iana: 'Asia/Shanghai',    lon: 120.0 },
  { id: 'JP',   label: '日本',     iana: 'Asia/Tokyo',       lon: 139.7 },
  { id: 'KR',   label: '韓國',     iana: 'Asia/Seoul',       lon: 127.0 },
  { id: 'SG',   label: '新加坡',   iana: 'Asia/Singapore',   lon: 103.8 },
  { id: 'MY',   label: '馬來西亞', iana: 'Asia/Kuala_Lumpur',lon: 101.7 },
  { id: 'USE',  label: '美東',     iana: 'America/New_York', lon: -74.0 },
  { id: 'USC',  label: '美中',     iana: 'America/Chicago',  lon: -87.6 },
  { id: 'USW',  label: '美西',     iana: 'America/Los_Angeles', lon: -118.2 },
  { id: 'USAK', label: '阿拉斯加', iana: 'America/Anchorage',   lon: -149.9 },
  { id: 'CAE',  label: '加拿大東部', iana: 'America/Toronto',   lon: -79.4 },
  { id: 'CAW',  label: '加拿大西部', iana: 'America/Vancouver', lon: -123.1 },
  { id: 'UK',   label: '英國',     iana: 'Europe/London',    lon: -0.13 },
  { id: 'FR',   label: '法國',     iana: 'Europe/Paris',     lon: 2.35 },
  { id: 'AUS',  label: '澳洲東部', iana: 'Australia/Sydney', lon: 151.2 },
  { id: 'NZ',   label: '紐西蘭',   iana: 'Pacific/Auckland', lon: 174.8 },
  { id: 'ZA',   label: '南非',     iana: 'Africa/Johannesburg', lon: 28.2 },
];

export function regionById(id) {
  const r = REGIONS.find(x => x.id === id);
  if (!r) throw new Error(`未知出生地代碼: ${id}（可用: ${REGIONS.map(x => x.id).join(', ')}）`);
  return r;
}

function partsInTz(instantMs, iana) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: iana, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const p = {};
  for (const part of dtf.formatToParts(new Date(instantMs))) p[part.type] = part.value;
  return { year: +p.year, month: +p.month, day: +p.day, hour: +p.hour, minute: +p.minute };
}

function tzOffsetMs(instantMs, iana) {
  const t = partsInTz(instantMs, iana);
  return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute) - instantMs;
}

// 當地民用時 → UTC Date（定點迭代兩次收斂 DST 邊界）
export function localToUtc(dateStr, timeStr, iana) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '12:00').split(':').map(Number);
  const base = Date.UTC(y, m - 1, d, hh, mm || 0);
  let guess = base - tzOffsetMs(base, iana);
  guess = base - tzOffsetMs(guess, iana);
  return new Date(guess);
}

// UTC → 東八區民用時（農曆換日基準）
export function beijingParts(utcDate) {
  const t = partsInTz(utcDate.getTime(), 'Asia/Shanghai');
  const pad = n => String(n).padStart(2, '0');
  return {
    ...t,
    date: `${t.year}-${pad(t.month)}-${pad(t.day)}`,
    time: `${pad(t.hour)}:${pad(t.minute)}`,
  };
}

export const hourIndexOf = hh => (hh === 23 ? 0 : Math.floor(((hh + 1) % 24) / 2));

/** 真太陽時（stem-branch：VSOP87D 均差 + 經度校正，含歷史 DST）*/
export function trueSolar(dateStr, timeStr, region) {
  const reg = typeof region === 'string' ? regionById(region) : region;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '12:00').split(':').map(Number);
  const r = wallClockToSolarTime(y, m, d, hh, mm || 0, reg.iana, reg.lon);
  const sh = r.trueSolarTime.getUTCHours();
  return {
    hourIndex: hourIndexOf(sh),
    solarTime: `${String(sh).padStart(2, '0')}:${String(r.trueSolarTime.getUTCMinutes()).padStart(2, '0')}`,
    shiftMinutes: +r.totalCorrection.toFixed(2),
    equationOfTime: +r.equationOfTime.toFixed(2),
    longitudeCorrection: +r.longitudeCorrection.toFixed(2),
  };
}

// 主入口：{ date, time, region: 'USE' | regionObj, hourMode: 'local'|'truesolar'|'beijing' }
export function resolveBirth({ date, time, region, hourMode = 'local' }) {
  const reg = typeof region === 'string' ? regionById(region) : region;
  const utc = localToUtc(date, time, reg.iana);
  const bj = beijingParts(utc);
  const [hh, mm] = (time || '12:00').split(':').map(Number);

  const out = {
    utc: utc.toISOString(),
    region: { id: reg.id, label: reg.label, iana: reg.iana, lon: reg.lon },
    local: { date, time, hourIndex: hourIndexOf(hh) },
    beijing: { date: bj.date, time: bj.time, hourIndex: hourIndexOf(bj.hour) },
  };

  if (hourMode === 'beijing') {
    out.selected = { ...out.beijing, school: '東八區換算' };
    return out;
  }

  let idx = out.local.hourIndex;
  let note = '當地時辰（倪海廈派）';
  if (hourMode === 'truesolar') {
    const ts = trueSolar(date, time, reg);
    idx = ts.hourIndex;
    note = `真太陽時（校正 ${ts.shiftMinutes >= 0 ? '+' : ''}${ts.shiftMinutes} 分）`;
    out.trueSolar = ts;
  }
  out.selected = { date, time, hourIndex: idx, school: note };
  return out;
}
