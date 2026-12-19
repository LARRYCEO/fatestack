const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync('docs/index.html', 'utf8');
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match => !/type\s*=\s*["'](?:importmap|application\/json)["']/i.test(match[1]));

for (const [index, match] of scripts.entries()) {
  new vm.Script(match[2], { filename: `inline-${index + 1}.js` });
}
assert.doesNotMatch(html, /偵測到瀏覽器防護封鎖本站功能|偵測到部分功能被瀏覽器防護封鎖|網站功能暫時未能連線/);
assert.match(html, /window\.location\.hostname === 'larryceo\.github\.io' \? 'https:\/\/www\.akasha-eye\.com'/);
console.log(`Checked ${scripts.length} inline scripts: syntax OK; blocking warnings removed; GitHub Pages API configured`);
