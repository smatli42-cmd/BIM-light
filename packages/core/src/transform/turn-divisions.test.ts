// Dělení povrchů po otočení a zrcadlení domu (docs/revize/2026-12-24-data-ai.md RD-103): obklad u umyvadla
// musí po zrcadlení zůstat u umyvadla, dlažba u vchodu po otočení u vchodu.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { surfacePoint } from '../covering/frame.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { apply, mirrorAcross, rotationAbout, type Similarity } from '../group/placement.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';

function everything(m: Model): Record<string, string[]> {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  return sel;
}

function run(m: Model, name: string, params: Record<string, unknown>): Model {
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const r = e.execute(name, { ...everything(m), ...params });
  if (!r.ok) throw new Error(r.error.message);
  return e.model;
}

type Place = { kind: string; at: readonly number[] };

/** Těžiště dílů s typem a výměrou (dm²); `t` = kam se mají zobrazit. */
function places(m: Model, t: Similarity | null, rooms = Object.keys(m.rooms)): Place[] {
  return rooms
    .flatMap((id) => roomSurfaces(m, m.rooms[id]!))
    .filter((s) => s.region)
    .map((s) => {
      let [area, x, y] = [0, 0, 0];
      for (const ring of s.polygons.flatMap((p) => [p.outer, ...p.holes]))
        ring.forEach((a: Vec2, i) => {
          const b = ring[(i + 1) % ring.length]!;
          const c = (a.x * b.y - b.x * a.y) / 2;
          [area, x, y] = [area + c, x + (c * (a.x + b.x)) / 3, y + (c * (a.y + b.y)) / 3];
        });
      const c = surfacePoint(s.frame, vec(x / area, y / area));
      const p = t ? apply(t, c) : c;
      return { kind: `${s.place} ${s.typeId}`, at: [area / 1e4, p.x, p.y, c.z] };
    });
}

/** Stejné díly na stejných místech (na 2 mm a 2 dm²; na pořadí nezáleží). */
function expectSame(got: readonly Place[], want: readonly Place[]) {
  const same = (a: Place, b: Place) => a.kind === b.kind && a.at.every((v, i) => Math.abs(v - b.at[i]!) < 2);
  expect(got).toHaveLength(want.length);
  expect(want.filter((w) => !got.some((g) => same(g, w)))).toEqual([]);
}

const mirror = { a: vec(3003, 0), b: vec(3003, 1000) };
const turn = (angleDeg: number) => ({ center: vec(3, 7), angleDeg });
const WAYS: [string, Record<string, unknown>, Similarity][] = [
  ['zrcadlení', { mirror }, mirrorAcross(mirror.a, mirror.b)],
  ['otočení o 90°', { rotate: turn(90) }, rotationAbout(vec(3, 7), 90)],
  ['otočení o 30°', { rotate: turn(30) }, rotationAbout(vec(3, 7), 30)],
];

describe('revize 2026-12-24 RD-103: dělení povrchů jde se svým domem', () => {
  describe.each(['deleni-ploch', 'deleni-podlahy', 'deleni-sikme', 'deleni-steny'])('%s', (key) => {
    const m = buildSample(
      SAMPLES.find((s) => s.key === key)!,
      sequentialIds(),
    );

    it.each(WAYS)('RD-103: díly po úpravě „%s“ leží na svém místě', (_n, params, t) => {
      const out = run(m, 'selection.transform', params);
      expect(places(m, t).length).toBeGreaterThan(0);
      expectSame(places(out, null), places(m, t));
      expect(checkIntegrity(out).filter((i) => i.severity === 'error')).toEqual([]);
    });

    it('RD-103: zrcadlená kopie má díly na svém místě a dvojí zrcadlení vrátí původní dělení', () => {
      const far = { a: vec(50_000, 0), b: vec(50_000, 1000) };
      const copy = run(m, 'selection.transform', { mirror: far, copy: true });
      const fresh = Object.keys(copy.rooms).filter((id) => !m.rooms[id]);
      expectSame(places(copy, null, fresh), places(m, mirrorAcross(far.a, far.b)));
      const back = run(run(m, 'selection.transform', { mirror }), 'selection.transform', { mirror });
      expectSame(places(back, null), places(m, null));
    });
  });

  it('RD-103: líc přerušený příčkou – díl zůstane na svém úseku', () => {
    const f = fixture();
    const p = [vec(0, 0), vec(0, 3000), vec(6000, 3000), vec(6000, 0)];
    const walls = p.map((q, i) => f.line(q, p[(i + 1) % 4]!));
    f.line(vec(2000, 3000), vec(2000, 1500));
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(4000, 800) });
    const typeId = Object.values(f.model.coveringTypes).find((c) => c.kind === 'tiling')!.id;
    const parts = ['ref', 'opp'].flatMap((side) => {
      const at = { roomId, wallId: walls[1], side, run: 1, u0: 200, u1: 700, typeId };
      const r = f.editor.execute('covering.addRegion', at);
      return r.ok ? [side] : [];
    });
    expect(parts).toHaveLength(1);
    expect(places(f.model, null)).toHaveLength(1);
    for (const [, params, t] of WAYS)
      expectSame(places(run(f.model, 'selection.transform', params), null), places(f.model, t));
  });
});
