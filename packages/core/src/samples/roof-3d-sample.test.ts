// Hlášení uživatele 2026-11-28: „ve 3D nejsou vidět střechy“ a „testovací objekty s krovy mají připojenou
// stěnu ke střeše, a tím pádem je pozednice ve stěně“. Ukázky se střechou mají vrstvu Střechy ve 3D zapnutou
// (kromě krov-skryti, která skrývání ukazuje záměrně) a žádná stěna neprorůstá pozednicí.
import { describe, expect, it } from 'vitest';
import { beamSolid, hull2 } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import { clipRect, planePolygon, polygonsArea } from '../covering/polygon.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { layerState } from '../view/effective.ts';
import { allWalls } from '../wall/queries.ts';
import { wallFootprint, wallLayerPrisms } from '../wall-roof/attach.ts';
import { zAt } from '../wall-roof/underside.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { buildSample, findSample, SAMPLES } from './index.ts';

const HIDDEN_ON_PURPOSE = new Set(['krov-skryti']);

const build = (key: string): Model => {
  const s = findSample(key);
  if (!s) throw new Error(`Chybí ukázka ${key}`);
  return buildSample(s, sequentialIds());
};

/** Nejvyšší bod vršku stěny nad půdorysem pozednice (mm), nebo null = stěna pozednici nepotká. */
function wallTopUnder(m: Model, wallId: string, plate: readonly { x: number; y: number }[]): number | null {
  const w = allWalls(m).find((x) => x.id === wallId);
  if (!w) return null;
  const h = wallHeight(m, w);
  const prisms = wallLayerPrisms(m, w, [wallFootprint(m, w)], h.bottom, h.flatTop) ?? [];
  let top: number | null = null;
  for (const p of prisms) {
    const under = clipRect(planePolygon(p.polygon), plate);
    if (polygonsArea(under) < 100) continue;
    for (const q of under.flatMap((u) => u.outer)) top = Math.max(top ?? -Infinity, zAt(p.top, q));
  }
  return top;
}

describe('hlášení uživatele 2026-11-28: střechy ve 3D a pozednice na koruně zdi v ukázkách', () => {
  it.each(SAMPLES.map((s) => s.key))(
    '%s: se střechou má ve všech 3D pohledech zapnutou vrstvu Střechy (kromě krov-skryti)',
    (key) => {
      const m = build(key);
      if (!allRoofs(m).length) return;
      const layer = Object.values(m.display.layers).find((l) => l.name === 'Střechy');
      if (!layer) throw new Error(`${key}: chybí vrstva Střechy`);
      const visible = Object.values(m.views3d).every((v) => layerState(m.display, v, layer.id).visible);
      expect(visible).toBe(!HIDDEN_ON_PURPOSE.has(key));
    },
  );

  it.each(['strechy-pozednice', 'krov', 'krov-generator', 'krov-spojit', 'dum'])(
    '%s: stěny připojené ke střeše končí pod pozednicí (žádná pozednice ve stěně)',
    (key) => {
      const m = build(key);
      const plates = allBeams(m).filter((b) => b.role === 'wallplate');
      expect(plates.length).toBeGreaterThan(0);
      const attached = allWalls(m).filter((w) => w.roofAttach);
      expect(attached.length).toBeGreaterThan(0);
      let met = 0;
      for (const b of plates) {
        const pts = beamSolid(m, b).faces.flat();
        const bottom = Math.min(...pts.map((p) => p.z));
        for (const w of attached) {
          const top = wallTopUnder(m, w.id, hull2(pts));
          if (top === null) continue;
          met++;
          expect(top, `${key}: stěna ${w.id} pod pozednicí ${b.id}`).toBeLessThanOrEqual(bottom + 0.5);
        }
      }
      expect(met).toBeGreaterThan(0);
    },
  );
});
