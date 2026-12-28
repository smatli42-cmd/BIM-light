// Hlídač výkonu desek u stěn (memo/work-counts.ts): při posunu stěny se zkouší jen změněné stěny (fronta VJ-2)
// a deska podle místnosti nepočítá výšky ani objem (fronta VJ-3). Výsledek je stejný jako úplný výpočet.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { roomFloorShape } from '../room/floor.ts';
import { roomGeometry } from '../room/geometry.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { FIELD, wallGrid } from '../testing/wall-grid.ts';
import { allWalls } from '../wall/queries.ts';
import { contactEdges } from './contact-edges.ts';
import { detachedSegments, mergeFree } from './edge-path.ts';
import { linkedShape } from './link.ts';
import { allSlabs, getSlab } from './queries.ts';
import type { Slab } from './types.ts';
import { changedWalls, linkFromWalls } from './wall-contact.ts';

/** Úplný výpočet: každá hrana proti všem stěnám modelu. */
const complete = (m: Model, s: Slab, walls: ReadonlySet<Id>): Slab => {
  const edges = s.edges ?? [];
  const merged = mergeFree(edges, contactEdges(m, s, s.outline, detachedSegments(s), walls));
  const n = (xs: typeof edges) => xs.filter((e) => e.link).length;
  return n(merged) > n(edges) ? { ...s, edges: merged } : s;
};

const box = (x: number, y: number, w: number, h: number): Vec2[] => [
  vec(x, y),
  vec(x + w, y),
  vec(x + w, y + h),
  vec(x, y + h),
];

describe('fronta VJ-2: dotyk od změněné stěny', () => {
  it('fronta VJ-2: volné hrany vzdálených desek se zkoušejí jen proti posunuté stěně', () => {
    const g = wallGrid(5, 4);
    const typeId = Object.keys(g.editor.model.slabTypes)[0];
    for (let i = 0; i < 6; i++)
      g.run('slab.create', { storeyId: g.storeyId, typeId, outline: box(40000 + i * 5000, 0, 3000, 3000) });
    const wall = g.walls().find((w) => w.path.start.x === FIELD && w.path.end.x === FIELD);
    const start = g.editor.model;
    const before = workCounts();
    g.run('selection.move', { wallIds: [wall?.id], vector: { x: 60, y: 0 } });
    // Šest desek po čtyřech hranách jen proti posunuté stěně a sousedům, kteří se s ní protáhli.
    const changed = changedWalls(start, g.editor.model).size;
    expect(changed).toBeLessThan(g.walls().length / 3);
    expect(workSince(before).slabEdgeWall).toBeLessThanOrEqual(6 * 4 * changed);
  });

  it('fronta VJ-2: vazba je stejná jako při úplném hledání – i se sousedy na téže čáře', () => {
    let touched = 0;
    const step = fc.integer({ min: -4, max: 4 }).map((n) => n * 50);
    fc.assert(
      fc.property(fc.array(fc.tuple(step, step), { minLength: 4, maxLength: 4 }), fc.boolean(), (d, both) => {
        const f = fixture();
        const typeId = Object.keys(f.model.slabTypes)[0];
        const slab = f.run('slab.create', {
          storeyId: f.storeyId,
          typeId,
          outline: box(0, 0, 4000, 3000),
        })[0]!;
        const at = (i: number) => d[i] as [number, number];
        // Dvě stěny za sebou na jedné čáře, příčná stěna, vzdálená stěna.
        const ids = [
          f.line(vec(4000, -200 + at(0)[1]), vec(4000, 1500)),
          f.line(vec(4000 + at(1)[0], 1500), vec(4000 + at(1)[0], 3200)),
          f.line(vec(at(2)[0], 3000 + at(2)[1]), vec(4000, 3000 + at(2)[1])),
          f.line(vec(9000, at(3)[1]), vec(9000, 3000)),
        ];
        // Deska s volnými hranami, jako by se jí stěny dotkly teprve teď.
        const s: Slab = { ...getSlab(f.model, slab), edges: [{}, {}, {}, {}] };
        for (const changed of both ? [ids, ids.slice(0, 2)] : ids.map((id) => [id])) {
          const set = new Set(changed);
          const r = linkFromWalls(f.model, s, set);
          expect(r.slab).toEqual(complete(f.model, s, set));
          touched += r.linked;
        }
      }),
      { numRuns: 40, seed: 7 },
    );
    expect(touched).toBeGreaterThan(20);
  });

  it('fronta VJ-2: řada tětiv podél obloukové stěny se naváže stejně jako při úplném hledání', () => {
    const f = fixture();
    const base = f.line(vec(0, 0), vec(4000, 0), { referenceLine: 'axis' });
    const arc = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(4000, 0), end: vec(0, 0), bulge: 1 },
      referenceLine: 'axis',
    })[0]!;
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
    const [id] = f.run('slab.create', { storeyId: f.storeyId, typeId, walls: { wallIds: [base, arc] } });
    const slab = getSlab(f.model, id!);
    const free: Slab = { ...slab, edges: slab.outline.map(() => ({})) };
    for (const changed of [[arc], [base], [arc, base]]) {
      const r = linkFromWalls(f.model, free, new Set(changed));
      expect(r.linked).toBe(changed.length);
      expect(r.slab).toEqual(complete(f.model, free, new Set(changed)));
    }
    expect(slab.edges?.some((e) => (e.segments ?? 1) > 5)).toBe(true);
  });

  it.each(['dum', 'zaklady', 'krov'])(
    'fronta VJ-2: ukázka %s – deska s uvolněnými hranami dá od stěny totéž co úplné hledání',
    (key) => {
      const m = key === 'dum' ? houseEditor().editor.model : buildSample(findSample(key)!, sequentialIds());
      let linked = 0;
      for (const s of allSlabs(m).filter((x) => x.edges && !x.link)) {
        const free: Slab = { ...s, edges: s.outline.map(() => ({})) };
        for (const w of allWalls(m).filter((_, i) => key !== 'dum' || i % 3 === 0)) {
          const set = new Set([w.id]);
          const r = linkFromWalls(m, free, set);
          expect(r.slab).toEqual(complete(m, free, set));
          linked += r.linked;
        }
      }
      expect(linked).toBeGreaterThan(0);
    },
  );
});

describe('fronta VJ-3: deska podle místnosti', () => {
  it('fronta VJ-3: obrys podlahy se počítá bez výšek a objemu a je stejný jako z celé geometrie', () => {
    const m = houseEditor().editor.model;
    let doors = 0;
    for (const r of Object.values(m.rooms)) {
      const before = workCounts();
      const shape = linkedShape(m, { kind: 'room', roomId: r.id });
      expect(workSince(before).roomGeometry).toBe(0);
      const g = roomGeometry(m, r);
      if (g.state !== 'ok') continue;
      const full = roomFloorShape(m, r, g);
      if (full !== g) doors++;
      expect(shape?.holes).toEqual(full.holes);
      expect(new Set(shape?.outline)).toEqual(new Set(full.outline));
    }
    expect(doors).toBeGreaterThan(0);
  });

  it('fronta VJ-3: deska jde za posunutou stěnou místnosti; Zpět a Znovu sedí', () => {
    const g = wallGrid(2, 1);
    const roomId = Object.keys(g.editor.model.rooms)[0]!;
    const typeId = Object.keys(g.editor.model.slabTypes)[0];
    const [id] = g.run('slab.create', { storeyId: g.storeyId, typeId, roomId });
    const outline = () => getSlab(g.editor.model, id!).outline;
    const was = outline();
    const wall = g.walls().find((w) => w.path.start.x === FIELD && w.path.end.x === FIELD);
    g.run('selection.move', { wallIds: [wall?.id], vector: { x: 200, y: 0 } });
    const now = outline();
    expect(Math.max(...now.map((p) => p.x))).not.toBe(Math.max(...was.map((p) => p.x)));
    g.editor.undo();
    expect(outline()).toEqual(was);
    g.editor.redo();
    expect(outline()).toEqual(now);
  });
});
