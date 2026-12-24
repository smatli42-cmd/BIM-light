// Svislý úsek madla (docs/revize/2026-12-24-data-ai.md RD-112): na podestě madlo přeskočí výšku svisle;
// jeho průřez nesmí záviset na šumu souřadnic – po otočení domu by se jinak pootočil.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { RAILING_TYPE_LIBRARY } from './library.ts';
import { railingParts } from './parts.ts';
import { railingSolids } from './solids.ts';
import type { RailingType } from './types.ts';

const P = 'revize 2026-12-24 RD-112';

/** Rozměr svislého úseku madla podél trasy a napříč trasou (trasa pod úhlem `deg`, šum na setiny mikrometru). */
function riser(deg: number, noise: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const [d, n] = [
    { x: Math.cos(a), y: Math.sin(a) },
    { x: -Math.sin(a), y: Math.cos(a) },
  ];
  const at = (s: number, z: number, e = 0): Vec3 => ({ x: d.x * s + e, y: d.y * s - e, z });
  const type: RailingType = { ...RAILING_TYPE_LIBRARY[0]!, id: 't', mark: 'Z1' };
  const flat: RailingType = { ...type, topRail: { ...type.topRail, profile: 'rect', width: 60, depth: 12 } };
  const parts = railingParts(
    [at(0, 0), at(1000, 0), at(1000, 200, noise), at(2000, 200)],
    1000,
    flat,
    [0, 0],
  );
  const rail = railingSolids(parts).find((s) => s.key === 'rail:2');
  const ps = rail?.faces.flat() ?? [];
  const span = (v: { x: number; y: number }) => {
    const k = ps.map((q) => q.x * v.x + q.y * v.y);
    return Math.round(Math.max(...k) - Math.min(...k));
  };
  return [span(d), span(n)];
}

describe(`${P}: průřez madla ve svislém úseku`, () => {
  it.each([0, 30, 90])(`${P}: při natočení %s° je šířka madla napříč trasou`, (deg) => {
    for (const noise of [0, 1e-9, -1e-9]) expect(riser(deg, noise)).toEqual([12, 60]);
  });
});
