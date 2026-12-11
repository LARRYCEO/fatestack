/**
 * Zi Wei Dou Shu layer — wraps the `iztro` engine (MIT, SylarLong).
 * We never let an LLM compute a chart; this module is the single source of truth.
 */
import { astro } from 'iztro';

/**
 * Compute a Zi Wei chart from solar date.
 * @param {string} dateStr  solar date 'YYYY-M-D' (proleptic Gregorian)
 * @param {number} hourIndex  0–12 (0 = 早子時 23:00, 1 = 丑時 … 12 = 晚子時) — iztro convention
 * @param {'M'|'F'} gender
 * @param {'zh-TW'|'zh-CN'|'en-US'} language
 */
export function computeZiWei(dateStr, hourIndex, gender, language = 'zh-TW') {
  astro.config({ language });
  const g = ({ M: 'male', F: 'female' })[gender] ?? gender;
  const astrolabe = astro.bySolar(dateStr, hourIndex, g, true, language);
  return JSON.parse(JSON.stringify(astrolabe.json ? astrolabe.json() : astrolabe));
}

/** Map HH:mm (24h) to iztro hourIndex (子時 split at 23:00). */
export function hourToIndex(hh, mm = 0) {
  if (hh === 23) return 0;            // 晚子時 → 早子時 index of next day is caller's concern; iztro treats 23:00 as index 0
  const branch = Math.floor(((hh + 1) % 24) / 2);
  return branch; // 0=子 1=丑 … 11=亥
}
