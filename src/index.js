import { computeZiWei, hourToIndex } from './ziwei.js';
import { computeBaZi } from './bazi.js';

export { computeZiWei, computeBaZi, hourToIndex };

/**
 * Unified chart — one call, both engines, one schema.
 * This is the shape the LLM interpretation layer consumes.
 *
 * @param {{date: string, time?: string, gender: 'M'|'F', calendar?: 'solar', language?: 'zh-TW'|'zh-CN'|'en-US'}} input
 *   date: 'YYYY-MM-DD' (solar). time: 'HH:mm' local, default '12:00'.
 */
export function computeChart(input) {
  const { date, gender, calendar = 'solar', language = 'zh-TW' } = input;
  const time = input.time ?? '12:00';
  if (calendar !== 'solar') throw new Error('v0.1 supports solar dates only; lunar conversion ships in v0.2');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);

  const compact = `${y}-${m}-${d}`;
  const ziwei = computeZiWei(compact, hourToIndex(hh, mm), gender, language);
  const bazi = computeBaZi(new Date(y, m - 1, d, hh, mm));

  return {
    engine: 'fatestack',
    version: '0.1.0',
    computed_at: new Date().toISOString(),
    input: { date, time, gender, calendar, language },
    bazi,
    ziwei,
    // yijing layer joins in v0.3 (liuyao/meihua modules)
  };
}
