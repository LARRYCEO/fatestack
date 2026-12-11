// V0.2 出生時間模型驗收測試（女兒情境 + 跨日邊界 + 三學派）
import { computeChart, resolveBirth, trueSolar } from '../src/index.js';

let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`PASS  ${name}`); }
  else { fail++; console.log(`FAIL  ${name}  ${detail}`); }
};
const B = s => JSON.stringify(s);

// ── 女兒情境：2020-01-15 09:00 美東（EST=UTC-5）→ UTC 14:00Z → 北京 22:00 ──
const r1 = resolveBirth({ date: '2020-01-15', time: '09:00', region: 'USE' });
ok('USE 瞬間=14:00Z', r1.utc === '2020-01-15T14:00:00.000Z', r1.utc);
ok('北京日=當地日（未跨日）', r1.beijing.date === '2020-01-15', r1.beijing.date);
ok('北京時=22:00', r1.beijing.time === '22:00', r1.beijing.time);
ok('當地時辰=巳(idx5)', r1.local.hourIndex === 5, B(r1.local));
ok('北京時辰=亥(idx11)', r1.beijing.hourIndex === 11, B(r1.beijing));
ok('預設學派=倪派當地', r1.selected.school.includes('當地') && r1.selected.hourIndex === 5, r1.selected.school);

// ── 跨日邊界：2020-07-15 21:30 美東（EDT=UTC-4）→ UTC 07-16 01:30Z ──
const r2 = resolveBirth({ date: '2020-07-15', time: '21:30', region: 'USE' });
ok('跨日：北京日=07-16', r2.beijing.date === '2020-07-16', r2.beijing.date);
const c2 = computeChart({ date: '2020-07-15', time: '21:30', gender: 'F', region: 'USE' });
ok('引擎農曆用北京日（ziwei.solarDate=07-16）', c2.ziwei.solarDate === '2020-7-16', c2.ziwei.solarDate);

// ── 三學派時柱差異（女兒案例）：斷時支，不斷干 ──
const cl = computeChart({ date: '2020-01-15', time: '09:00', gender: 'F', region: 'USE' });
const cb = computeChart({ date: '2020-01-15', time: '09:00', gender: 'F', region: 'USE', hourMode: 'beijing' });
const ct = computeChart({ date: '2020-01-15', time: '09:00', gender: 'F', region: 'USE', hourMode: 'truesolar' });
ok('倪派時支=巳', cl.bazi.hour.zhi === '巳', cl.bazi.hour.text);
ok('東八區時支=亥', cb.bazi.hour.zhi === '亥', cb.bazi.hour.text);
ok('真太陽時時支=巳', ct.bazi.hour.zhi === '巳', ct.bazi.hour.text);
const ts = trueSolar('2020-01-15', '09:00', 'USE');
ok('真太陽校正量合理(|shift|<45分)', Math.abs(ts.shiftMinutes) < 45, B(ts));
ok('倪派與真太陽同盤（校正未跨時辰）', cl.ziwei.chineseDate === ct.ziwei.chineseDate);
ok('倪派與東八區盤不同（時柱/可能日柱）', cl.ziwei.chineseDate !== cb.ziwei.chineseDate);

// ── 台灣對照：行為與 v0.1 一致 ──
const cTW = computeChart({ date: '1995-06-15', time: '14:30', gender: 'F', region: 'TW' });
ok('台灣案例四柱不變（乙亥 壬午 丁丑 丁未）', cTW.ziwei.chineseDate === '乙亥 壬午 丁丑 丁未', cTW.ziwei.chineseDate);
const cPlain = computeChart({ date: '1995-06-15', time: '14:30', gender: 'F' });
ok('無 region 行為與 v0.1 相容', cPlain.ziwei.chineseDate === '乙亥 壬午 丁丑 丁未', cPlain.ziwei.chineseDate);

// ── 十二宮仍在 ──
ok('ziwei 12宮', Array.isArray(cl.ziwei.palaces) && cl.ziwei.palaces.length === 12, String(cl.ziwei.palaces?.length));

// ── 馬斯克案例：1971-06-28 07:30 南非比勒陀利亞（SAST=UTC+2，無 DST）──
const rM = resolveBirth({ date: '1971-06-28', time: '07:30', region: 'ZA' });
ok('南非瞬間=05:30Z', rM.utc === '1971-06-28T05:30:00.000Z', rM.utc);
ok('南非北京日=當地日', rM.beijing.date === '1971-06-28', rM.beijing.date);
ok('南非當地時辰=辰(idx4)', rM.local.hourIndex === 4, B(rM.local));
ok('南非北京時辰=未(idx7)', rM.beijing.hourIndex === 7, B(rM.beijing));
const cM = computeChart({ date: '1971-06-28', time: '07:30', gender: 'M', region: 'ZA', hourMode: 'beijing' });
ok('東八區模式時支=未', cM.bazi.hour.zhi === '未', cM.bazi.hour.text);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
