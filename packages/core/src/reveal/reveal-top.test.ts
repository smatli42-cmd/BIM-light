// Zateplení nahoře zvlášť (ostění O1, připomínka uživatele 2026-12-25 „mělo mít nastavení i nahoře přes rám okna“):
// horní míra v řezu, pohledu, 3D a výkazu, půdorys beze změny; oblouk, šikmina, ozub a kulaté okno.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { wallRevealSolids } from '../solids-3d/reveal-solids.ts';
import { H, inSection, setup, volume, W, wallHeightOf } from '../testing/reveal-fixture.ts';
import { insetOutline, topIsTangent } from '../window/inset.ts';
import { ARC_SEGMENTS, shapeOutline } from '../window/shape.ts';
import type { WindowShape } from '../window/types.ts';
import { revealAreas } from './area.ts';
import { openingCuts3d } from './solid.ts';
import { openingInView } from './view.ts';

const N = 'navrh-nastaveni-zobrazeni / ostění nahoře';
type S = ReturnType<typeof setup>;
const D = 230;

const type = (s: S, p: object) => s.f.run('windowType.update', { typeId: s.t, ...p });
const row = (s: S, layer: number) => revealAreas(s.f.model, s.op()).find((r) => r.layer === layer);
const plans = (s: S) => [0, 1, 2, 3].map((i) => s.hole(i));

/** Díra v pohledu z obou stran: šířka a výška. */
function seen(s: S) {
  const at = (points: unknown) =>
    sectionFrame({ kind: 'elevation', depth: null, points } as unknown as Section);
  const holes = [
    [vec(0, -3000), vec(6000, -3000)],
    [vec(6000, 3000), vec(0, 3000)],
  ].map((p) => openingInView(s.f.model, s.op(), s.f.wall(s.w), at(p))!.hole);
  const size = (k: 'x' | 'y', h: (typeof holes)[number]) =>
    Math.max(...h.map((q) => q[k])) - Math.min(...h.map((q) => q[k]));
  return holes.map((h) => [Math.round(size('x', h)), Math.round(size('y', h))]);
}

/** Hrany sítě, které nemají protějšek (uzavřené těleso = 0). */
function openEdges(mesh: readonly number[]): number {
  const key = (i: number) => [0, 1, 2].map((k) => Math.round(mesh[i + k]! * 100)).join();
  const count = new Map<string, number>();
  for (let i = 0; i + 8 < mesh.length; i += 9) {
    const v = [key(i), key(i + 3), key(i + 6)] as const;
    if (new Set(v).size < 3) continue;
    for (const [a, b] of [
      [v[0], v[1]],
      [v[1], v[2]],
      [v[2], v[0]],
    ] as const) {
      count.set(`${a}|${b}`, (count.get(`${a}|${b}`) ?? 0) + 1);
      count.set(`${b}|${a}`, (count.get(`${b}|${a}`) ?? 0) - 1);
    }
  }
  return [...count.values()].filter((n) => n !== 0).length;
}

describe(`${N}: obdélníkové okno`, () => {
  it(`${N}: 3D – kde zateplení do ostění nezachází (nahoře 0), zůstane hrana vrstvy v nadpraží`, () => {
    const s = setup();
    // Skryje se hrana uprostřed nadpraží `drop` mm pod stavebním otvorem v některé hloubce stěny?
    const hidden = (drop: number) => {
      const mask = openingCuts3d(s.f.model, s.op(), s.f.wall(s.w)).edgeMask!;
      const z = s.place().bottom + H - drop;
      return Array.from({ length: 1001 }, (_, i) => i - 500).some((y) => mask([2500, y, z]));
    };
    type(s, { insulationOverlap: 30, insulationOverlapTop: 0 });
    expect(hidden(0)).toBe(false);
    type(s, { insulationOverlapTop: 30 });
    expect(hidden(30)).toBe(true);
  });

  it(`${N}: výchozí = stejné jako na stranách; táž hodnota zapsaná zvlášť nic nezmění`, () => {
    const s = setup();
    const all = () => [plans(s), [0, 2, 3].map((i) => inSection(s, i)), volume(s, 2), seen(s)];
    const before = all();
    type(s, { insulationOverlapTop: 30, insulationRevealTop: 0 });
    expect(all()).toEqual(before);
    expect(row(s, 2)).toMatchObject({ thickness: 30, thicknessTop: 30 });
  });

  it(`${N}: jiná míra se projeví v řezu, pohledu, 3D a výkazu, půdorys se nezmění`, () => {
    const s = setup();
    const [h, plan] = [wallHeightOf(s), plans(s)];
    type(s, { insulationOverlapTop: 70 });
    expect(inSection(s, 2)).toBeCloseTo((h - H + 70) * 150 + 70 * (D - 160), 0);
    expect(inSection(s, 3)).toBeCloseTo((h - H + 80) * 10 + 10 * (D - 10), 0);
    expect(seen(s)).toContainEqual([W - 80, H - 80]);
    expect(plans(s)).toEqual(plan);
    const ring = W * H - (W - 60) * (H - 70);
    const eps = (s.length(2) * h - (W - 60) * (H - 70)) * 150 + ring * (D - 160);
    expect(volume(s, 2) / 1e6).toBeCloseTo(eps / 1e6, 1);
    expect(row(s, 2)).toMatchObject({ thickness: 30, thicknessTop: 70 });
  });

  it(`${N}: 0 nahoře – v nadpraží zateplení není, omítka jde po zdivu, plocha jen z boků`, () => {
    const s = setup();
    const h = wallHeightOf(s);
    type(s, { insulationOverlapTop: 0 });
    expect(inSection(s, 2)).toBeCloseTo((h - H) * 150, 0);
    expect(inSection(s, 3)).toBeCloseTo((h - H + 10) * 10 + 10 * (D - 10), 0);
    expect(seen(s)).toContainEqual([W - 80, H - 10]);
    expect(row(s, 2)!.area).toBeCloseTo(2 * H * (D - 160), 0);
    expect(row(s, 3)!.area).toBeCloseTo((2 * H + W) * D, 0);
    for (const x of wallRevealSolids(s.f.model, s.f.wall(s.w))) expect(openEdges(x.mesh)).toBe(0);
  });

  it(`${N}: naopak 0 na stranách a 50 nahoře – plocha jen z nadpraží, tělesa uzavřená`, () => {
    const s = setup();
    type(s, { insulationOverlap: 0, insulationOverlapTop: 50 });
    expect(row(s, 2)).toMatchObject({ thickness: 0, thicknessTop: 50 });
    expect(row(s, 2)!.area).toBeCloseTo(W * (D - 160), 0);
    expect(s.hole(2)).toBeCloseTo(W * 150, 0);
    expect(seen(s)).toContainEqual([W - 20, H - 60]);
    for (const x of wallRevealSolids(s.f.model, s.f.wall(s.w))) expect(openEdges(x.mesh)).toBe(0);
  });

  it(`${N}: tloušťka v ostění nahoře platí jen u rámu hlouběji než zateplení`, () => {
    const s = setup();
    type(s, { insulationReveal: 40, insulationRevealTop: 60 });
    expect(row(s, 2)).toMatchObject({ thickness: 40, thicknessTop: 60 });
    type(s, { placement: { ref: 'core', offset: 0 } });
    expect(row(s, 2)).toBeUndefined();
    const h = wallHeightOf(s);
    expect(inSection(s, 2)).toBeCloseTo((h - H + 30) * 150, 0);
  });

  it(`${N}: přepis u kusu má přednost před typem, null ho zruší`, () => {
    const s = setup();
    const tops = () => row(s, 2)!.thicknessTop;
    type(s, { insulationOverlapTop: 50 });
    s.f.run('opening.setReveal', { openingIds: [s.id], overlapTop: 0, insulationTop: 20 });
    expect(tops()).toBe(20);
    s.f.run('opening.setReveal', { openingIds: [s.id], overlapTop: null, insulationTop: null });
    expect(tops()).toBe(50);
    expect(Object.keys(s.op().fill!)).not.toContain('insulationOverlapTop');
    type(s, { insulationOverlapTop: null });
    expect(tops()).toBe(30);
    // Bez vlastní horní míry sleduje strany i s přepisem kusu.
    s.f.run('opening.setInsulationOverlap', { openingIds: [s.id], overlap: 45 });
    expect(tops()).toBe(45);
  });

  it(`${N}: bezrámové okno zůstává beze změny`, () => {
    const s = setup();
    type(s, { frameless: true });
    const before = [inSection(s, 2), volume(s, 2), seen(s)];
    type(s, { insulationOverlapTop: 80, insulationRevealTop: 80 });
    expect([inSection(s, 2), volume(s, 2), seen(s)]).toEqual(before);
  });

  it(`${N}: ozub – čelo na stranách a nahoře obalí každé svou tloušťkou, plocha po ručním výpočtu`, () => {
    const s = setup();
    type(s, { insulationOverlapTop: 0, reveals: { exterior: { kind: 'rebate', width: 60, depth: 100 } } });
    const wide = 2 * (H + 60) + W + 120;
    const face = (W + 120) * (H + 60) - W * H;
    expect(row(s, 3)!.area).toBeCloseTo(wide * 100 + face + (2 * H + W) * 130, 0);
    expect(row(s, 2)!.area).toBeCloseTo(2 * H * (D - 160), 0);
    for (const x of wallRevealSolids(s.f.model, s.f.wall(s.w))) expect(openEdges(x.mesh)).toBe(0);
  });
});

describe(`${N}: oblouk, šikmina a kruh`, () => {
  const outline = (shape: WindowShape, w = W) => shapeOutline(shape, { x0: 0, x1: w, z0: 0, z1: H });
  const inset = (shape: WindowShape, side: number, top: number, w = W) =>
    insetOutline(outline(shape, w), { side, top, bottom: 0 });
  const topOf = (pts: readonly { y: number }[]) => Math.max(...pts.map((q) => q.y));

  it(`${N}: půlkruh – u paty míra stran, ve vrcholu horní míra, bez zlomu`, () => {
    const pts = inset({ kind: 'arch' }, 30, 70);
    expect(topIsTangent(outline({ kind: 'arch' }))).toBe(true);
    expect(H - topOf(pts)).toBeCloseTo(70, 0);
    expect(Math.max(...pts.map((q) => q.x))).toBeCloseTo(W - 30, 3);
    // Sousední úsečky oblouku i pata svírají stejný malý úhel (7,5°, u paty polovina).
    const arc = pts.slice(1);
    const turns = arc.slice(1, -1).map((q, i) => {
      const [a, b] = [arc[i]!, arc[i + 2]!];
      const d = Math.atan2(b.y - q.y, b.x - q.x) - Math.atan2(q.y - a.y, q.x - a.x);
      return Math.abs(((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI);
    });
    expect(Math.max(...turns)).toBeLessThan((Math.PI / ARC_SEGMENTS) * 1.01);
  });

  it(`${N}: nízký půlkruh – pata oblouku neklesne pod parapet, obrys se nekříží`, () => {
    const low = shapeOutline({ kind: 'arch' }, { x0: 0, x1: 900, z0: 0, z1: 500 });
    for (const bottom of [0, 20]) {
      const pts = insetOutline(low, { side: 30, top: 120, bottom });
      expect(pts).toHaveLength(low.length);
      expect(Math.min(...pts.map((q) => q.y))).toBeCloseTo(bottom, 6);
      expect(Math.max(...pts.map((q) => q.y))).toBeCloseTo(380, 0);
      pts.forEach((a, i) => {
        const [b, c] = [pts[(i + 1) % pts.length]!, pts[(i + 2) % pts.length]!];
        const l = Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y);
        expect(((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) / l).toBeGreaterThan(-1e-6);
      });
    }
  });

  it(`${N}: segment – horní míra po celém oblouku, i když je pata za bokem; počet bodů se nezmění`, () => {
    const shape = { kind: 'segment', rise: 120 } as const;
    for (const [side, top] of [
      [90, 0],
      [0, 90],
      [30, 70],
    ] as const) {
      const pts = inset(shape, side, top);
      expect(pts).toHaveLength(outline(shape).length);
      expect(H - topOf(pts)).toBeCloseTo(top, 1);
      expect(Math.max(...pts.map((q) => q.x))).toBeCloseTo(W - side, 3);
      expect(Math.min(...pts.map((q) => q.x))).toBeCloseTo(side, 3);
      // Pořád konvexní proti směru hodin.
      pts.forEach((a, i) => {
        const [b, c] = [pts[(i + 1) % pts.length]!, pts[(i + 2) % pts.length]!];
        const l = Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y);
        expect(((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) / l).toBeGreaterThan(-1e-6);
      });
    }
  });

  it.each([
    ['okno-oblouk', 0],
    ['okno-oblouk', 80],
    ['segment', 0],
    ['segment', 80],
    ['okno-sikme', 0],
    ['okno-sikme', 80],
  ])(`${N}: %s, nahoře %i – uzavřená tělesa, půdorys beze změny, řez podle horní míry`, (template, top) => {
    const segment = template === 'segment';
    const s = setup(segment ? {} : { template });
    if (segment) type(s, { shape: { kind: 'segment', rise: 150 }, insulationOverlap: 60 });
    const [before, plan] = [inSection(s, 2), plans(s)];
    type(s, { insulationOverlapTop: top });
    const more = inSection(s, 2) - before;
    expect(plans(s)).toEqual(plan);
    expect(Math.sign(more)).toBe(Math.sign(top - (segment ? 60 : 30)));
    for (const x of wallRevealSolids(s.f.model, s.f.wall(s.w))) expect(openEdges(x.mesh)).toBe(0);
    expect(
      wallSolids(s.f.model, s.f.wall(s.w))
        .flatMap((x) => x.mesh ?? [])
        .every(Number.isFinite),
    ).toBe(true);
  });

  it(`${N}: kulaté okno má jednu míru po celém obvodu, horní neplatí`, () => {
    const s = setup();
    type(s, { shape: { kind: 'round' }, height: W });
    const before = [inSection(s, 2), row(s, 2)];
    type(s, { insulationOverlapTop: 0, insulationRevealTop: 90 });
    expect([inSection(s, 2), row(s, 2)]).toEqual(before);
  });
});
