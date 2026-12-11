import { computeZiWei, hourToIndex } from './ziwei.js';
import { computeBaZi } from './bazi.js';
import { resolveBirth } from './birthplace.js';

export { computeZiWei, computeBaZi, hourToIndex };
export { resolveBirth, REGIONS, regionById, trueSolar } from './birthplace.js';

/**
 * Unified chart — one call, both engines, one schema.
 * This is the shape the LLM interpretation layer consumes.
 *
 * @param {object} input
 *   date: 'YYYY-MM-DD' (solar, birth-place civil time).
 *   time: 'HH:mm' birth-place civil time, default '12:00'.
 *   gender: 'M'|'F'
 *   calendar: 'solar' (v0.1; lunar input ships later)
 *   language: 'zh-TW'|'zh-CN'|'en-US'
 *   region:   optional — REGIONS id (e.g. 'TW','USE') or {iana,lon,label} object.
 *             When given, the birth instant is resolved via docs/timezone-model.md:
 *             lunar date always follows the Beijing civil day; the hour pillar
 *             follows hourMode.
 *   hourMode: 'local'（倪海廈派，預設） | 'truesolar'（經度+均差） | 'beijing'（東八區換算）
 */
export function computeChart(input) {
  const { date, gender, calendar = 'solar', language = 'zh-TW', region, hourMode = 'local' } = input;
  const time = input.time ?? '12:00';
  if (calendar !== 'solar') throw new Error('v0.1 supports solar dates only; lunar conversion ships in v0.2');

  let engineDate = date;
  let engineIdx = null;
  let birth = null;

  if (region) {
    birth = resolveBirth({ date, time, region, hourMode });
    engineDate = birth.beijing.date;       // 農曆換日永遠以北京民用時為準
    engineIdx = birth.selected.hourIndex;
  }

  const [y, m, d] = engineDate.split('-').map(Number);
  if (engineIdx === null) {
    const [hh, mm] = time.split(':').map(Number);
    engineIdx = hourToIndex(hh, mm);
  }

  const ziwei = computeZiWei(`${y}-${m}-${d}`, engineIdx, gender, language);
  // bazi 層維持 v0.1 契約：傳入「牆鐘 Date」，時辰由 engineIdx 起點小時表達
  const startHour = engineIdx === 0 ? 23 : engineIdx * 2 - 1;
  const bazi = computeBaZi(new Date(y, m - 1, d, startHour, 0));

  return {
    engine: 'fatestack',
    version: '0.2.0',
    computed_at: new Date().toISOString(),
    input: { date, time, gender, calendar, language, region: region ?? null, hourMode },
    birth,                       // 出生時間模型全文（時區/北京時/學派），無 region 時為 null
    bazi,
    ziwei,
    // yijing layer joins in v0.3 (liuyao/meihua modules)
    // western layer (computeBirthChart) joins the Akashic module — stem-branch already ships it
  };
}
