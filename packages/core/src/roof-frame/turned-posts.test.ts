// Sloupky krovu v domě natočeném o obecný úhel (docs/revize/2026-12-24-data-ai.md RD-105): stály rovnoběžně
// s osami výkresu místo s vaznicí a vzpěry s pásky k nim končily šikmo.
import { describe, expect, it } from 'vitest';
import { beamSolid } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { apply, rotationAbout } from '../group/placement.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';

const ROLES = ['post', 'strut', 'brace', 'collarBeam'];
const beams = (m: Model) =>
  Object.values(m.elements).filter((e): e is Beam => e.category === 'beam' && ROLES.includes(e.role));

function turned(m: Model, angleDeg: number): Model {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const r = e.execute('selection.transform', { ...sel, rotate: { center: vec(0, 0), angleDeg } });
  if (!r.ok) throw new Error(r.error.message);
  return e.model;
}

describe('revize 2026-12-24 RD-105: krov domu natočeného o obecný úhel', () => {
  const m = buildSample(
    SAMPLES.find((s) => s.key === 'stresni-okna')!,
    sequentialIds(),
  );

  it.each([30, -50, 90, 135])('RD-105: po otočení o %s° má každý sloupek, vzpěra i pásek týž tvar', (deg) => {
    const [t, out] = [rotationAbout(vec(0, 0), deg), turned(m, deg)];
    expect(new Set(beams(m).map((b) => b.role)).size).toBe(4);
    for (const b of beams(m)) {
      const now = beamSolid(out, out.elements[b.id] as Beam).faces.flat();
      for (const p of beamSolid(m, b).faces.flat()) {
        const q = { ...apply(t, p), z: p.z };
        const near = Math.min(...now.map((x) => Math.hypot(x.x - q.x, x.y - q.y, x.z - q.z)));
        expect(near, `${b.role} ${b.id}`).toBeLessThan(1);
      }
    }
  });
});
