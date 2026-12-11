/**
 * BaZi (Four Pillars) layer — wraps `@4n6h4x0r/stem-branch`,
 * the astronomy-grade Chinese calendar engine (solar terms verified vs JPL DE441).
 */
import { computeFourPillars } from '@4n6h4x0r/stem-branch';

/**
 * Compute four pillars from a local Date.
 * NOTE v0.1: pass a Date constructed in the birth location's wall-clock time.
 * True-solar-time + historical-DST pipeline ships in v0.2 (wallClockToSolarTime).
 */
export function computeBaZi(date) {
  const p = computeFourPillars(date);
  // Normalize to plain serializable shape
  const pick = (pillar) => ({
    gan: pillar?.gan ?? pillar?.stem ?? null,
    zhi: pillar?.zhi ?? pillar?.branch ?? null,
    text: pillar?.text ?? `${pillar?.gan ?? pillar?.stem ?? ''}${pillar?.zhi ?? pillar?.branch ?? ''}`,
  });
  return {
    year: pick(p.year),
    month: pick(p.month),
    day: pick(p.day),
    hour: pick(p.hour),
    raw: p,
  };
}
