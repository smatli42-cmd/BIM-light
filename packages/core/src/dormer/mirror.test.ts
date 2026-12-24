// Vikýř v zrcadleném domě (docs/revize/2026-12-24-data-ai.md RD-107): každý díl, okno i roh zůstane na svém
// místě v zrcadle, i když generátor vede stěny vikýře podél okapu, který po zrcadlení běží opačně.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { pathLength, pointAt, vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putOpenings } from '../model/update.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { dormerElements } from './generate.ts';

function everything(m: Model): Record<string, string[]> {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  return sel;
}

const wallsOf = (m: Model) => {
  const d = Object.values(m.dormers)[0]!;
  return dormerElements(m, d.id).filter((e): e is Wall => e.category === 'wall');
};

/** Ukázka s vikýřem, jehož druhé okno stojí mimo střed čela. */
function scene(): Model {
  const m = buildSample(
    SAMPLES.find((s) => s.key === 'vikyr')!,
    sequentialIds(),
  );
  const front = wallsOf(m).find((w) => w.generator?.key === 'front')!;
  const last = Object.values(m.openings)
    .filter((o) => o.hostId === front.id && o.fill)
    .at(-1)!;
  return putOpenings(m, [{ ...last, offset: last.offset + 250 }]);
}

type Flip = (x: number, y: number) => string;
const at: Flip = (x, y) => `${Math.round(x) + 0} ${Math.round(y) + 0}`;

/** Kde stojí stěny vikýře, okna v nich a jejich závěsy (podle id). */
function places(m: Model, f: Flip): string[] {
  return wallsOf(m).flatMap((w) => {
    const L = pathLength(w.path);
    const spot = (s: number) => {
      const p = pointAt(w.path, s / L);
      return f(p.x, p.y);
    };
    const holes = Object.values(m.openings).filter((o) => o.hostId === w.id);
    return [
      `stěna ${w.id} ${spot(L / 2)}`,
      ...holes.map((o) => `okno ${o.id} ${spot(o.offset + o.width / 2)}`),
      ...holes.map((o) => `závěs ${o.id} ${spot(o.offset + (o.fill?.mirror ? o.width : 0))}`),
    ];
  });
}

const volumes = (m: Model, like: Model) =>
  allWalls(like).map((w) => wallQuantities(m, m.elements[w.id] as Wall, 0).volume.toFixed(2));

const AXES: [string, object, Flip][] = [
  ['zleva doprava', { a: vec(3000, 0), b: vec(3000, 1000) }, (x, y) => at(6000 - x, y)],
  ['zepředu dozadu', { a: vec(0, 3000), b: vec(1000, 3000) }, (x, y) => at(x, 6000 - y)],
];

describe('revize 2026-12-24 RD-107: zrcadlený dům s vikýřem', () => {
  const m = scene();
  const mirrored = (from: Model, mirror: object) => {
    const e = new Editor(from, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const r = e.execute('selection.transform', { ...everything(from), mirror });
    if (!r.ok) throw new Error(r.error.message);
    return e.model;
  };

  it.each(AXES)('RD-107: %s – čelo, bočnice, okna i závěsy jsou v zrcadle na svém místě', (_n, mirror, f) => {
    const after = mirrored(m, mirror);
    expect(places(after, at).sort()).toEqual(places(m, f).sort());
    expect(volumes(after, m)).toEqual(volumes(m, m));
  });

  it('RD-107: smazaná bočnice chybí po zrcadlení na téže straně', () => {
    const cheek = wallsOf(m).find((w) => w.generator?.key === 'cheekB')!;
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5) });
    expect(e.execute('wall.delete', { wallIds: [cheek.id] }).ok).toBe(true);
    const [, mirror, f] = AXES[0]!;
    expect(places(mirrored(e.model, mirror), at).sort()).toEqual(places(e.model, f).sort());
  });
});
