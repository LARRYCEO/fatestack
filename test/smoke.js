/** Smoke test — golden-sample sanity checks. Expand into the 716k-case suite philosophy over time. */
import { computeChart, hourToIndex } from '../src/index.js';

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
  if (!cond) failures++;
};

// hourIndex mapping
check('hourToIndex 00:30 → 子(0)', hourToIndex(0, 30) === 0);
check('hourToIndex 14:30 → 未(7)', hourToIndex(14, 30) === 7);
check('hourToIndex 23:15 → 子(0)', hourToIndex(23, 15) === 0);

// Full chart
const c = computeChart({ date: '1990-05-15', time: '14:30', gender: 'M', language: 'zh-TW' });
check('bazi year pillar present', !!c.bazi?.year?.text, c.bazi?.year?.text);
check('bazi month pillar present', !!c.bazi?.month?.text, c.bazi?.month?.text);
check('bazi day pillar present', !!c.bazi?.day?.text, c.bazi?.day?.text);
check('bazi hour pillar present', !!c.bazi?.hour?.text, c.bazi?.hour?.text);
check('ziwei palaces present', Array.isArray(c.ziwei?.palaces) && c.ziwei.palaces.length === 12, `palaces=${c.ziwei?.palaces?.length}`);
check('ziwei has earthlyBranchOfSoulPalace-ish meta', !!c.ziwei);

// Cross-engine sanity: 1990-05-15 14:30 is 庚午年 (1990 = 庚午)
check('year pillar = 庚午', c.bazi.year.text === '庚午', c.bazi.year.text);

console.log(failures ? `\n${failures} failure(s)` : '\nAll green.');
process.exit(failures ? 1 : 0);
