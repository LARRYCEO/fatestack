#!/usr/bin/env node
/** FateStack CLI — dual-chart (Zi Wei + BaZi) from the command line.
 *  Usage: node src/cli.js 1990-05-15 14:30 F [zh-TW] [--place USE] [--hourmode local|truesolar|beijing]
 */
import { computeChart } from './index.js';

const argv = process.argv.slice(2);
const flags = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--place') flags.region = argv[++i];
  else if (argv[i] === '--hourmode') flags.hourMode = argv[++i];
  else if (!flags._pos) (flags._pos = []).push(argv[i]);
  else flags._pos.push(argv[i]);
}
const [date, time = '12:00', gender = 'M', language = 'zh-TW'] = flags._pos || [];

if (!date) {
  console.error('Usage: node src/cli.js <YYYY-MM-DD> [HH:mm] [M|F] [lang] [--place <REGION>] [--hourmode local|truesolar|beijing]');
  console.error('Regions: TW HK CN JP KR SG MY USE USC USW USAK CAE CAW UK FR AUS NZ');
  process.exit(1);
}
if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(date)) {
  console.error(`date must be YYYY-MM-DD (solar, birth-place civil time), got: ${date}`);
  process.exit(1);
}

try {
  const chart = computeChart({ date, time, gender, language, region: flags.region, hourMode: flags.hourMode });
  console.log(JSON.stringify(chart, null, 2));
} catch (err) {
  console.error('Chart computation failed:', err.message);
  process.exit(1);
}
