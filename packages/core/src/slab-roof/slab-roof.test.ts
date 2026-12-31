// Pokyn uživatele 2026-12-01: strop podkroví jako kategorie desky a jeho napojení na šikmou střechu jedním
// klikem se spojením společných vrstev (vzor Archicad). Scéna `strop-strecha`.
import { describe, expect, it } from 'vitest';
import { tagLayout } from '../composition-tag/content.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofSolids } from '../roof/solids.ts';
import { roofCut } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { slabCut } from '../section/cut.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Slab } from '../slab/types.ts';
import { ceilingSolids } from './solids.ts';

function scene() {
  const m = buildSample(findSample('strop-strecha')!, sequentialIds());
  const slab = Object.values(m.elements).find((e) => e.category === 'slab') as Slab;
  const roof = Object.values(m.elements).find((e) => e.category === 'roof') as Roof;
  const section = Object.values(m.sections).find((s) => s.name === 'Řez podkrovím')!;
  return { m, slab, roof, section };
}

const ys = (pts: readonly { y: number }[]) => pts.map((p) => p.y);
const mat = (m: Model, id: string) => m.materials[id]?.name;

describe('pokyn uživatele 2026-12-01 / strop podkroví napojený na střechu', () => {
  it('strop-strecha: kategorie desky Strop (ceiling), výchozí typ S1 = SDK, parozábrana, krokve s izolací', () => {
    const { m, slab } = scene();
    expect(slab.slabFunction).toBe('ceiling');
    expect(slab.ifcClass).toBe('IfcSlab');
    const t = m.slabTypes[slab.typeId]!;
    expect(t.mark).toBe('S1');
    const layers = m.compositions[t.compositionId]!.layers.map((l) => mat(m, l.materialId));
    expect(layers).toEqual(['Sádrokarton', 'Parozábrana', 'Krokve s tepelnou izolací']);
  });

  it('strop-strecha: napojení je uložený vztah na obě roviny sedlové střechy', () => {
    const { slab, roof } = scene();
    expect(slab.roofJoin).toEqual({ roofId: roof.id, planes: [0, 2] });
  });

  it('strop-strecha: strop se prodlouží ke střeše – spodní líc k vnitřnímu kouty, horní k vnějšímu (pokos)', () => {
    const { m, slab } = scene();
    const s = ceilingSolids(m, slab);
    expect(s).toHaveLength(3);
    // Spodní líc 4986: líc SDK střechy z = 3000 + y − 14·√2 → y ≈ 2006; horní líc 5200 → 1917 (krokve 200).
    expect(Math.min(...ys(s[0]!.bottom))).toBeCloseTo(2005.8, 0);
    expect(Math.max(...ys(s[0]!.bottom))).toBeCloseTo(8000 - 2005.8, 0);
    expect(Math.min(...ys(s[2]!.top))).toBeCloseTo(1917.2, 0);
    expect(Math.max(...ys(s[2]!.top))).toBeCloseTo(8000 - 1917.2, 0);
  });

  it('strop-strecha: společné vrstvy střechy končí na stropu, krytina a podklad pokračují k hřebeni', () => {
    const { m, roof } = scene();
    const top = (layer: number) =>
      Math.max(
        ...roofSolids(m, roof)
          // Přesah štítu leží mimo strop a skladbu má celou (nálezy z praxe 30. 12. 2026).
          .filter((s) => s.layer === layer && (layer > 2 || s.top.some((p) => p.x > 1 && p.x < 9999)))
          .flatMap((s) => s.top.map((p) => p.z)),
      );
    for (const layer of [0, 1, 2]) expect(top(layer)).toBeLessThanOrEqual(5200.1);
    // Hřeben: ref 3000 + 4000 · tg 45° = 7000 + tloušťky nad krokvemi.
    for (const layer of [3, 4, 5, 6]) expect(top(layer)).toBeGreaterThan(7200);
  });

  it('strop-strecha: v řezu izolace stropu navazuje na izolaci střechy v pokosu a čára mezi nimi není', () => {
    const { m, slab, roof, section } = scene();
    const f = effectiveFrame(m.sectionPresets, section);
    const rafters = (pieces: { materialId: string; shapes: readonly PlanePolygon[] }[]) =>
      pieces.filter((p) => mat(m, p.materialId) === 'Krokve s tepelnou izolací').flatMap((p) => p.shapes);
    const ceiling = rafters(slabCut(m, slab, f, null))[0]!.outer;
    const roofs = rafters(roofCut(m, roof, f, null)).map((p) => p.outer);
    // Pokos vlevo: vnější kout (u 3417, z 5200) a horní líc společných vrstev stropu (u 3500, z 5000).
    const a = ceiling.find((q) => Math.abs(q.y - 5200) < 0.01 && q.x < 5000)!;
    const b = ceiling.find((q) => Math.abs(q.y - 5000) < 0.01 && q.x < 5000)!;
    const shared = (q: Vec2) => roofs.some((r) => r.some((x) => Math.hypot(x.x - q.x, x.y - q.y) < 0.01));
    expect(shared(a) && shared(b)).toBe(true);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const lines = drawSection(m, section.id).primitives.filter((p) => p.kind === 'line');
    const hit = lines.some((p) => {
      const pts = p.kind === 'line' ? (p.closed ? [...p.points, p.points[0]!] : p.points) : [];
      return pts.some((q, i) => {
        const r = pts[i + 1];
        if (!r) return false;
        const l = Math.hypot(r.x - q.x, r.y - q.y) || 1;
        const cr = Math.abs((r.x - q.x) * (mid.y - q.y) - (r.y - q.y) * (mid.x - q.x)) / l;
        const t = ((mid.x - q.x) * (r.x - q.x) + (mid.y - q.y) * (r.y - q.y)) / (l * l);
        return cr < 0.5 && t > 0 && t < 1;
      });
    });
    expect(hit).toBe(false);
  });

  it('strop-strecha: popis skladby nad stropem ukáže jen zbylé vrstvy (S02), pod stropem celou skladbu', () => {
    const { m, roof, section } = scene();
    const tags = Object.values(m.compositionTags).filter((t) => t.elementId === roof.id);
    const counts = tags.map((t) => tagLayout(m, section, t)?.layers.map((l) => l.material) ?? []);
    expect(counts.map((c) => c.length).sort()).toEqual([4, 7]);
    const above = counts.find((c) => c.length === 4)!;
    expect(above).toEqual(['Krytina pálená', 'Dřevo', 'Dřevo', 'Pojistná hydroizolace']);
  });
  it('strop-strecha: otvor pro půdní schody je v řezu mezera ve všech vrstvách stropu (u 5700–6400)', () => {
    const { m, slab, section } = scene();
    const f = effectiveFrame(m.sectionPresets, section);
    const pieces = slabCut(m, slab, f, null);
    const inGap = (u: number) =>
      pieces.some((p) =>
        p.shapes.some(
          (sh) => Math.min(...sh.outer.map((q) => q.x)) < u && Math.max(...sh.outer.map((q) => q.x)) > u,
        ),
      );
    expect(inGap(6000)).toBe(false);
    expect(inGap(5000)).toBe(true);
    expect(inGap(7000)).toBe(true);
  });
});
