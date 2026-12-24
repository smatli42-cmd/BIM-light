// Revize 2026-12-24 RV-34 až RV-36: co je v řezu a pohledu vidět – okno se ořezává jako jeho stěna, úsek zalomeného
// řezu a rameno desky nekreslí nic před svou rovinou, zakrývá jen to, co je v daném místě opravdu blíž.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { sectionContent } from './content.ts';
import { drawSection } from './draw.ts';
import { sectionPickBox } from './pick.ts';

/** Čáry prvku na výkrese řezu: [u0, z0, u1, z1]. */
const lines = (f: Fixture, sectionId: string, id: string) =>
  drawSection(f.model, sectionId).primitives.flatMap((p) => {
    if (p.kind !== 'line' || p.source.elementId !== id) return [];
    return p.points.slice(1).map((b, i) => [p.points[i]!.x, p.points[i]!.y, b.x, b.y].map(Math.round));
  });

const make = (f: Fixture, name: string, params: unknown) => f.run(name, params)[0] as string;
const wallWithWindow = (f: Fixture, y = 0) => {
  const wall = f.line(vec(0, y), vec(8000, y));
  // Okno 900 × 1200, parapet 900, u = 5500–6400.
  const win = make(f, 'window.place', { wallId: wall, template: 'okno-1k', offset: 5500 });
  return { wall, win };
};

it('revize 12-24 RV-34: okno v pohledu: za hloubkou pohledu se nekreslí (jako jeho stěna)', () => {
  const f = fixture();
  const { wall, win } = wallWithWindow(f);
  const s = make(f, 'section.create', { start: vec(0, -5000), end: vec(8000, -5000), depth: 2000 });
  expect(lines(f, s, wall)).toHaveLength(0);
  expect(lines(f, s, win)).toHaveLength(0);
});

it('revize 12-24 RV-34: okno v pohledu: mimo šířku výkresu (délku čáry řezu) se nekreslí', () => {
  const f = fixture();
  const { win } = wallWithWindow(f);
  const s = make(f, 'section.create', { start: vec(0, -1000), end: vec(3000, -1000) });
  expect(Math.max(0, ...lines(f, s, win).flatMap(([a = 0, , b = 0]) => [a, b]))).toBeLessThanOrEqual(3000);
});

it('revize 12-24 RV-34: zalomený řez: okno před rovinou svého úseku se nekreslí', () => {
  const f = fixture();
  const { win } = wallWithWindow(f);
  const points = [vec(0, -4000), vec(4000, -4000), vec(4000, 2000), vec(8000, 2000)];
  expect(lines(f, make(f, 'section.create', { points }), win)).toHaveLength(0);
});

it('revize 12-24 RV-34: zalomený řez: okno za rovinou svého úseku se kreslí', () => {
  const f = fixture();
  const { win } = wallWithWindow(f);
  const points = [vec(0, 2000), vec(4000, 2000), vec(4000, -2000), vec(8000, -2000)];
  expect(lines(f, make(f, 'section.create', { points }), win).length).toBeGreaterThan(0);
});

const range = { bottom: -500, top: 1500 };
const top = (r: number[][]) => Math.max(...r.flatMap(([, a = 0, , b = 0]) => [a, b]));

it('revize 12-24 RV-34: rozsah výšky řezu: okno v pohledu končí na horní mezi jako stěna', () => {
  const f = fixture();
  const { wall, win } = wallWithWindow(f);
  const s = make(f, 'section.create', { start: vec(0, -1000), end: vec(8000, -1000), range });
  expect(top(lines(f, s, wall))).toBe(1500);
  expect(top(lines(f, s, win))).toBeLessThanOrEqual(1500);
});

it('revize 12-24 RV-34: rozsah výšky řezu: řezané okno končí na horní mezi v kresbě i v obsahu', () => {
  const f = fixture();
  const { win } = wallWithWindow(f);
  const s = make(f, 'section.create', { start: vec(6000, -1000), end: vec(6000, 1000), range });
  expect(top(lines(f, s, win))).toBeLessThanOrEqual(1500);
  expect(sectionContent(f.model, f.model.sections[s]!).fills[0]?.top).toBeLessThanOrEqual(1500);
});

it('revize 12-24 RV-34: okno celé nad rozsahem výšky nejde v řezu vybrat ani rámečkem', () => {
  const f = fixture();
  const { wall, win } = wallWithWindow(f);
  const low = { bottom: -500, top: 600 };
  const id = make(f, 'section.create', { start: vec(0, -1000), end: vec(8000, -1000), range: low });
  const s = f.model.sections[id]!;
  for (const crossing of [true, false]) {
    expect(sectionPickBox(f.model, s, vec(100, 100), vec(300, 300), crossing)).not.toContain(win);
    expect(sectionPickBox(f.model, s, vec(-900, -900), vec(9000, 5000), crossing)).toEqual([wall]);
  }
});

it('revize 12-24 RV-34: hloubka pohledu končí uvnitř ostění: v otvoru stěny je vidět i okno', () => {
  const f = fixture();
  const { wall, win } = wallWithWindow(f);
  // Pohled končí 10 mm za osou čáry stěny, rám okna je hlouběji.
  const s = make(f, 'section.create', { start: vec(0, -1000), end: vec(8000, -1000), depth: 1010 });
  expect(lines(f, s, wall).length).toBeGreaterThan(0);
  expect(lines(f, s, win).length).toBeGreaterThan(0);
});

it('revize 12-24 RV-34: okno v šikmé stěně zčásti za hloubkou pohledu se kreslí po její mez', () => {
  const f = fixture();
  const wall = f.line(vec(0, 0), vec(8000, 4000));
  const win = make(f, 'window.place', { wallId: wall, template: 'okno-1k', offset: 4000 });
  // Stěna je v hloubce 1000 + u / 2; mez 3000 padne do šířky okna (u asi 3580–4380).
  const s = make(f, 'section.create', { start: vec(0, -1000), end: vec(8000, -1000), depth: 3000 });
  const right = (id: string) => Math.max(...lines(f, s, id).flatMap(([a = 0, , b = 0]) => [a, b]));
  expect(lines(f, s, win).length).toBeGreaterThan(0);
  expect(right(win)).toBeLessThan(4200);
  expect(Math.abs(right(wall) - right(win))).toBeLessThan(400);
});

/** Leží některá vodorovná čára přes bod u? */
const over = (r: number[][], u: number) =>
  r.some(([a = 0, z0, b = 0, z1]) => z0 === z1 && Math.min(a, b) < u && Math.max(a, b) > u);

it('revize 12-24 RV-35: zalomený řez: stěna před rovinou prostředního úseku nemá v něm čáry', () => {
  const f = fixture();
  const wall = f.line(vec(0, 1500), vec(6000, 1500));
  const points = [
    [0, 0],
    [2000, 0],
    [2000, 3000],
    [4000, 3000],
    [4000, 0],
    [6000, 0],
  ].map(([x = 0, y = 0]) => vec(x, y));
  const r = lines(f, make(f, 'section.create', { points }), wall);
  expect(over(r, 1000)).toBe(true);
  expect(over(r, 3000)).toBe(false);
});

it('revize 12-24 RV-35: deska do U řezaná přes ramena: mezi rameny není za rovinou nic', () => {
  const f = fixture();
  const outline = [
    [0, 0],
    [9000, 0],
    [9000, 6000],
    [6000, 6000],
    [6000, 2000],
    [3000, 2000],
    [3000, 6000],
    [0, 6000],
  ];
  const slab = make(f, 'slab.create', {
    storeyId: f.storeyId,
    typeId: Object.keys(f.model.slabTypes)[0],
    outline: outline.map(([x = 0, y = 0]) => vec(x, y)),
  });
  const s = make(f, 'section.create', { start: vec(-1000, 4000), end: vec(10000, 4000) });
  expect(over(lines(f, s, slab), 5500)).toBe(false);
});

/** Krátká stěna y = 3000 (x 4500–8000) s oknem; šikmá stěna (0,0)–(6000,6000) je v tom místě až za ní. */
function scene(slant: boolean) {
  const f = fixture();
  const look = make(f, 'appearance.create', {
    name: 'Plech',
    color: '#5a6066',
    hatchId: 'hatch.plech-falc-500',
  });
  const mat = Object.values(f.model.materials).find((m) => m.name === 'Zdivo keramické');
  f.run('material.update', { materialId: mat?.id, appearanceId: look });
  if (slant) f.line(vec(0, 0), vec(6000, 6000));
  const wall = f.line(vec(4500, 3000), vec(8000, 3000));
  const s = () =>
    make(f, 'section.create', { kind: 'elevation', start: vec(-1000, -2000), end: vec(9000, -2000) });
  return { f, wall, s };
}

it('revize 12-24 RV-36: zakrývání: okno před vzdálenou částí šikmé stěny zůstane v pohledu', () => {
  const count = (slant: boolean) => {
    const { f, wall, s } = scene(slant);
    const win = make(f, 'window.place', { wallId: wall, template: 'okno-1k', offset: 300 });
    const id = s();
    return lines(f, id, win).length;
  };
  expect(count(true)).toBe(count(false));
});

it('revize 12-24 RV-36: zakrývání: povrchová šrafa stěny před vzdálenou částí šikmé stěny zůstane', () => {
  const count = (slant: boolean) => {
    const { f, wall, s } = scene(slant);
    const id = s();
    return drawSection(f.model, id).primitives.filter(
      (p) => p.source.elementId === wall && p.source.role === 'povrchová šrafa',
    ).length;
  };
  expect(count(true)).toBe(count(false));
});
