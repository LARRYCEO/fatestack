#!/usr/bin/env node
/** FateStack CLI — dual-chart (Zi Wei + BaZi) from the command line.
 *  Usage: node src/cli.js 1990-05-15 14:30 F [zh-TW]
 */
import { computeChart } from './index.js';

const [date, time = '12:00', gender = 'M', language = 'zh-TW'] = process.argv.slice(2);

if (!date) {
  console.error('Usage: node src/cli.js <YYYY-MM-DD> [HH:mm] [M|F] [lang]');
  process.exit(1);
}
if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(date)) {
  console.error(`date must be YYYY-MM-DD (solar), got: ${date}`);
  process.exit(1);
}

try {
  const chart = computeChart({ date, time, gender, language });
  console.log(JSON.stringify(chart, null, 2));
} catch (err) {
  console.error('Chart computation failed:', err.message);
  process.exit(1);
}
