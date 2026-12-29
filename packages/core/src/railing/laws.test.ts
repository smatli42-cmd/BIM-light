// Zábradlí: světlá mezera bez výplně, výběr na skryté a zamčené vrstvě, smazaná deska pod úsekem (revize 12-29).
import { expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { stairGeometry } from '../stair/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { infillGap, railingChecks } from './checks.ts';
import { allRailings, railingGeometry } from './geometry.ts';
import { railingsAt } from './pick.ts';
import { RAILING_POST_ON_TREAD } from './types.ts';

const K = 'katalog-schodiste';

function balcony() {
  const f = fixture();
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const rect = { a: vec(0, 0), b: vec(4000, 2000) };
  const [slabId = ''] = f.run('slab.create', {
    storeyId: up,
    typeId: must(Object.keys(f.model.slabTypes)[0]),
    rect,
  });
  const segments = [
    { kind: 'slab-edge', slabId, from: 0, to: 1 },
    { kind: 'free', points: [vec(4000, 5000), vec(8000, 5000)] },
  ];
  const [id = ''] = f.run('railing.create', { storeyId: up, segments: [segments[1]] });
  const [onSlab = ''] = f.run('railing.create', { storeyId: up, segments: [segments[0]] });
  const view = () => must(Object.values(f.model.views).find((v) => v.storeyId === up));
  return { f, id, onSlab, slabId, view };
}

it(`${K} 31: bez výplně je mezera celá výška pod madlem`, () => {
  const { f, id } = balcony();
  const typeId = must(f.model.railings[id]).typeId;
  f.run('railingType.update', { typeId, infill: { kind: 'none' } });
  const g = railingGeometry(f.model, must(f.model.railings[id]));
  if (typeof g === 'string') throw new Error(g);
  const gap = must(railingChecks(g).find((c) => c.key === 'gap'));
  expect(gap.ok).toBe(false);
  expect(gap.text).toContain(`${g.height - g.type.topRail.depth} mm`);
});

it('pravidla-interakce / výběr: zábradlí na skryté ani zamčené vrstvě nejde vybrat', () => {
  const { f, id, view } = balcony();
  const at = () => railingsAt(f.model, view(), vec(6000, 5000), 50);
  expect(at()).toEqual([id]);
  const layerId = must(Object.values(f.model.display.layers).find((l) => /zábradlí/i.test(l.name))).id;
  f.run('view.setLayerState', { viewId: view().id, layerId, locked: true });
  expect(at()).toEqual([]);
  f.run('view.setLayerState', { viewId: view().id, layerId, locked: false, visible: false });
  expect(at()).toEqual([]);
});

it('revize 25-1: se smazanou deskou zmizí jen zábradlí po její hraně', () => {
  const { f, id, onSlab, slabId } = balcony();
  expect(allRailings(f.model).map((r) => r.id)).toEqual([id, onSlab]);
  f.run('selection.delete', { slabIds: [slabId] });
  expect(allRailings(f.model).map((r) => r.id)).toEqual([id]);
});

it(`${K} 31: skutečné mezery mezi lanky i tyčemi nepřesáhnou mezeru, kterou hlásí kontrola`, () => {
  const { f, id } = balcony();
  const typeId = must(f.model.railings[id]).typeId;
  const geo = () => {
    const g = railingGeometry(f.model, must(f.model.railings[id]));
    if (typeof g === 'string') throw new Error(g);
    return g;
  };
  const steps = (v: number[]) => v.slice(1).map((x, i) => x - must(v[i]));

  f.run('railingType.update', { typeId, infill: { kind: 'cables', spacing: 100, size: 6, bottomGap: 80 } });
  const cables = geo();
  const z = [...new Set(cables.parts.bars.filter((b) => b.kind === 'cable').map((b) => Math.round(b.a.z)))];
  // Lanka od mezery u podlahy po madlo: jejich rozteč i mezera pod madlem.
  const levels = [...z.sort((a, b) => a - b), 3000 + cables.height - cables.type.topRail.depth];
  expect(z.length).toBeGreaterThan(5);
  expect(levels[0]).toBeCloseTo(3080, 0);
  expect(Math.max(...steps(levels)) - 6).toBeLessThanOrEqual(infillGap(cables) + 1);
  expect(Math.max(...steps(levels))).toBeLessThanOrEqual(101);

  f.run('railingType.update', { typeId, infill: { kind: 'bars', spacing: 110, size: 12, bottomGap: 80 } });
  const bars = geo();
  const xs = bars.parts.bars.flatMap((b) => (b.kind === 'bar' || b.kind === 'post' ? [b.a.x] : []));
  expect(xs.length).toBeGreaterThan(30);
  const wide = steps(xs.sort((a, b) => a - b)).filter((d) => d > 110 + 12 + bars.type.posts.width);
  expect(wide).toEqual([]);
});

const KEYS = SAMPLES.map((s) => s.key).filter((k) => k.startsWith('schodiste'));

it.each(KEYS)(`${K} 32: %s – sloupky stojí na svém stupni nebo podestě a madlo je nad každým`, (key) => {
  const own = buildSample(must(SAMPLES.find((s) => s.key === key)), sequentialIds());
  // Sloupek u přední hrany, uprostřed i u zadní hrany stupně.
  for (const onTread of RAILING_POST_ON_TREAD) {
    const types = Object.values(own.railingTypes).map((t) => ({ ...t, posts: { ...t.posts, onTread } }));
    checkPosts({ ...own, railingTypes: Object.fromEntries(types.map((t) => [t.id, t])) });
  }
});

function checkPosts(m: Model) {
  for (const r of allRailings(m)) {
    const g = railingGeometry(m, r);
    if (typeof g === 'string' || g.type.posts.mount === 'side') continue;
    const stairs = r.segments.flatMap((s) => (s.kind === 'stair' ? [must(m.stairs[s.stairId])] : []));
    const floors = stairs.flatMap((s) => {
      const x = stairGeometry(m, s);
      if (typeof x === 'string') return [];
      const steps = x.skeleton.steps.flatMap((q) => (q.outline ? [{ z: q.z, outline: q.outline }] : []));
      return [...steps, ...x.layout.landings, { z: x.top, outline: [] }, { z: x.bottom, outline: [] }];
    });
    if (!floors.length) continue;
    const bad = g.parts.bars
      .filter((b) => b.kind === 'post')
      .flatMap((b) => {
        const own = floors.filter((f) => pointInPolygon(b.a, f.outline)).map((f) => f.z);
        const at = own.length ? own : floors.map((f) => f.z);
        const ok = at.some((z) => Math.abs(z - b.a.z) < 1) && b.b.z - b.a.z > 0.5 * g.height;
        return ok ? [] : [`${r.id}: ${[b.a.x, b.a.y, b.a.z, b.b.z].map(Math.round)} (${at.map(Math.round)})`];
      });
    expect(bad).toEqual([]);
  }
}

it(`${K} 33: záporný přesah madlo na svém konci zkrátí, druhý konec stojí`, () => {
  const { f, id } = balcony();
  const xs = () => {
    const g = railingGeometry(f.model, must(f.model.railings[id]));
    if (typeof g === 'string') throw new Error(g);
    const v = g.parts.rail.map((p) => p.x);
    return [Math.min(...v), Math.max(...v)].map(Math.round);
  };
  expect(xs()).toEqual([4000, 8000]);
  f.run('railing.update', { railingId: id, extendEnd: -500 });
  expect(xs()).toEqual([4000, 7500]);
  f.run('railing.update', { railingId: id, extendStart: -300 });
  expect(xs()).toEqual([4300, 7500]);
});
