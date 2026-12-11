# FateStack

> Unified Chinese metaphysics engine — **Zi Wei Dou Shu × BaZi × I Ching**. Deterministic charts, LLM-ready output.
> 統合命理引擎：紫微斗數 × 八字 × 易經。盤由引擎算，話由 AI 說。

FateStack is the open-source engine behind [NightOracle 夜問](https://github.com/LARRYCEO). It exists because LLMs hallucinate charts: lunar conversion, solar-term boundaries, true solar time. So we compute **deterministically** with astronomy-grade engines, and let LLMs do only what they're good at — interpretation.

## Philosophy

- **Compute first, then reason** — every chart is a pure function of birth data
- **Citable output** — every interpretation maps back to structured chart data
- **One schema** — Zi Wei palaces, BaZi pillars, and (v0.3) hexagrams in one JSON shape

## Install & use

```bash
npm install
node src/cli.js 1990-05-15 14:30 M zh-TW
```

```js
import { computeChart } from 'fatestack';
const chart = computeChart({ date: '1990-05-15', time: '14:30', gender: 'M', language: 'zh-TW' });
// → { engine, version, input, bazi: {year, month, day, hour}, ziwei: {palaces[12], ...} }
```

## Architecture

| Layer | Module | Engine underneath |
|---|---|---|
| 紫微斗數 | `src/ziwei.js` | [iztro](https://github.com/SylarLong/iztro) (MIT) — the de-facto standard JS chart library |
| 八字四柱 | `src/bazi.js` | [@4n6h4x0r/stem-branch](https://github.com/h4x0r/stem-branch) — solar terms verified to ~1s against JPL DE441 |
| 易經六爻/梅花 | `src/yijing/` (v0.3) | self-built, golden-sample tested |

## Roadmap

- **v0.1** ✅ dual chart (Zi Wei + BaZi) unified schema + CLI
- **v0.2** lunar input, true solar time pipeline, location/DST handling
- **v0.3** I Ching: Liuyao Najia casting + Meihua time-casting + 64-hexagram knowledge pack
- **v0.4** horoscope layers (decadal/yearly flow stars), pattern-rule pack (64 patterns)
- **v0.5** interpretation templates: `{claim, source, condition, plain-text}` — the citable layer

## License

MIT. Dependencies: iztro (MIT), stem-branch (MIT).
