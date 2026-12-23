// Pracovní deska v posunu, otočení, zrcadlení a po smazání skříňky (revize 2026-12-24 RN-2): výřezy, rohy, spoje
// a přesahy zůstanou na svém místě vůči skříňkám.
import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { fixture } from '../testing/fixture.ts';
import { checkIntegrity } from '../integrity/check.ts';

interface W {
  id: string;
  cabinetIds: string[];
  overhang: { left: number; right: number };
  outline: { x: number; y: number }[][];
  corners?: unknown[];
  cutouts?: { id: string; x: number; y: number; angle?: number }[];
}
const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };

function scene(xs = [0, 600, 1200]) {
  const c = start();
  const cabs = xs.map((x) =>
    must(c.ai.call<string[]>('cabinet.create', { storeyId: c.storeyId, ...BOX, point: { x, y: 0 } })[0]),
  );
  const [id] = c.ai.call<string[]>('worktop.create', { cabinetIds: cabs });
  const w = (x = id) => must(c.ai.call<W[]>('worktop.list', { worktopId: x })[0]);
  const box = (x = id) => {
    const p = w(x).outline.flat();
    const xs2 = p.map((q) => q.x);
    const ys = p.map((q) => q.y);
    return { x0: Math.min(...xs2), x1: Math.max(...xs2), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  return { c, cabs, id: must(id), w, box };
}
const key = (p: { x: number; y: number }) => `${(p.x + 0).toFixed(1)} ${(p.y + 0).toFixed(1)}`;
const rel = (s: ReturnType<typeof scene>, id = s.id) => {
  const h = must(s.w(id).cutouts?.[0]);
  const b = s.box(id);
  return { left: Math.round(h.x - b.x0), front: Math.round(h.y - b.y0) };
};

describe('STAV-nabytek E4e: pracovní deska jde se skříňkami (RN-2)', () => {
  it('základ 4: ruční výřez jde s posunutou deskou', () => {
    const s = scene();
    s.c.ai.call('cutout.add', { worktopId: s.id, shape: 'circle', x: 300, y: 300, width: 35 });
    const was = rel(s);
    s.c.ai.call('selection.move', { cabinetIds: s.cabs, worktopIds: [s.id], vector: { x: 5000, y: 0 } });
    expect(rel(s)).toEqual(was);
  });
  it('základ 4: ruční výřez jde s kopií desky', () => {
    const s = scene();
    s.c.ai.call('cutout.add', { worktopId: s.id, shape: 'circle', x: 300, y: 300, width: 35 });
    const was = rel(s);
    const ids = s.c.ai.call<string[]>('selection.copy', {
      cabinetIds: s.cabs,
      worktopIds: [s.id],
      vector: { x: 5000, y: 0 },
    });
    const copy = must(ids.find((x) => s.c.ai.call<W[]>('worktop.list', { worktopId: x }).length));
    expect(rel(s, copy)).toEqual(was);
  });
  it('základ 4: ruční výřez se otočí s deskou', () => {
    const s = scene();
    s.c.ai.call('cutout.add', { worktopId: s.id, shape: 'circle', x: 300, y: 300, width: 35 });
    s.c.ai.call('selection.transform', {
      cabinetIds: s.cabs,
      worktopIds: [s.id],
      rotate: { center: { x: 0, y: 0 }, angleDeg: 90 },
    });
    const h = must(s.w().cutouts?.[0]);
    expect([Math.round(h.x), Math.round(h.y)]).toEqual([-300, 300]);
  });
  it('základ 4: zaoblený roh na pravém konci přežije smazání první skříňky', () => {
    const s = scene();
    const b = s.box();
    s.c.ai.call('worktop.setCorners', {
      worktopId: s.id,
      corners: [{ at: { x: b.x1, y: b.y0 }, radius: 100 }],
    });
    const pts = s.w().outline.flat().length;
    s.c.ai.call('selection.delete', { cabinetIds: [s.cabs[0]] });
    expect(s.box().x1).toBe(b.x1);
    expect(s.w().outline.flat().length).toBe(pts);
  });
  it('základ 4: skříňka vyřazená z desky nenechá visící spoj', () => {
    const f = fixture();
    const cab = (x: number, y: number, angle: number) =>
      f.run('cabinet.create', { storeyId: f.storeyId, ...BOX, point: { x, y }, angle })[0] as string;
    const a = [cab(0, 0, 0), cab(600, 0, 0), cab(1200, 0, 0)];
    const b = cab(1240, 0, 270);
    const [w] = f.run('worktop.create', { cabinetIds: [...a, b] });
    f.run('worktop.setJunction', { worktopId: w, cabinetId: b, end: 'start', kind: 'butt' });
    f.run('worktop.update', { worktopId: w, cabinetIds: a });
    f.run('selection.delete', { cabinetIds: [b] });
    expect(checkIntegrity(f.model, { errorsOnly: true }).map((i) => i.message)).toEqual([]);
  });
  it('základ 4: zrcadlení prohodí levý a pravý přesah', () => {
    const s = scene();
    s.c.ai.call('worktop.update', { worktopId: s.id, overhang: { left: 300, right: 0 } });
    const b = s.box();
    s.c.ai.call('selection.transform', {
      cabinetIds: s.cabs,
      worktopIds: [s.id],
      mirror: { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } },
    });
    const n = s.box();
    expect([n.x0 + 0, n.x1 + 0]).toEqual([-b.x1 + 0, -b.x0 + 0]);
  });
  it('základ 4: zrcadlení překlopí natočený výřez, roh a spoj po ose', () => {
    const s = scene();
    const b = s.box();
    const d = s.c.ai;
    d.call('worktop.update', { worktopId: s.id, joints: [600] });
    d.call('worktop.setCorners', { worktopId: s.id, corners: [{ at: { x: b.x1, y: b.y0 }, radius: 100 }] });
    d.call('cutout.add', {
      worktopId: s.id,
      shape: 'rect',
      x: 300,
      y: 300,
      width: 100,
      depth: 50,
      angle: 20,
    });
    d.call('selection.transform', {
      cabinetIds: s.cabs,
      worktopIds: [s.id],
      mirror: { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } },
    });
    const w = s.w() as W & { joints: number[] };
    // Konce zaoblení: 100 mm od rohu, který byl vpravo vpředu a teď je vlevo vpředu.
    expect(w.outline.flat().map(key)).toEqual(expect.arrayContaining(['-1700.0 -20.0', '-1800.0 80.0']));
    expect(w.joints).toEqual([1200]);
    const h = must(w.cutouts?.[0]);
    expect([Math.round(h.x), Math.round(h.y), ((h.angle ?? 0) + 720) % 180]).toEqual([-300, 300, 160]);
  });
});
