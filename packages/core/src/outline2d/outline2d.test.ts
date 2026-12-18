// element.outline2d (navrh-pdf-podklad 6.2, PM4): obrysy dílů ze stejné geometrie jako 3D, sjednocení kusů
// tvarované desky, zakryté díly a pohledy z různých stran.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { elementOutline2d } from '../queries/element-outline2d.ts';
import { pm4Counter } from './test-counter.ts';
import { hiddenBy } from './outline2d.ts';
import { unionConvex } from './union.ts';

const P = 'navrh-pdf-podklad 6.2 / PM4';
type Part = {
  partId: string;
  name: string;
  hidden?: boolean;
  box: { x0: number; y0: number; x1: number; y1: number };
  points: number[][];
};
type Out = { elements: { parts: Part[] }[] };

function outlines(view: string) {
  const f = fixture();
  const id = pm4Counter(f);
  const r = elementOutline2d.run(f.model, { elementIds: [id], view: view as 'plan' }) as Out;
  return r.elements[0]!.parts;
}
const box = (p: Part | undefined) => p && [p.box.x0, p.box.y0, p.box.x1, p.box.y1];

describe(`${P}: element.outline2d`, () => {
  it(`${P}: půdorys – deska s rohem R 100 jako jeden obrys, boky pod deskou skryté, 14 lamel před čelem`, () => {
    const parts = outlines('plan');
    const desk = parts.find((p) => p.name === 'deska')!;
    expect(box(desk)).toEqual([0, 0, 3000, 700]);
    // Roh R 100 vypouklý: bod oblouku v 45° je 100 − 100/√2 ≈ 29,3 od obou hran.
    expect(desk.points.some(([x, y]) => Math.abs(x! - 29.3) < 0.2 && Math.abs(y! - 29.3) < 0.2)).toBe(true);
    expect(parts.filter((p) => p.name.startsWith('bok')).map((p) => p.hidden)).toEqual([true, true]);
    const slats = parts.filter((p) => p.name.startsWith('lamela'));
    expect(slats).toHaveLength(14);
    expect(box(slats[0])).toEqual([160, -40, 180, 0]);
    expect(slats.every((p) => !p.hidden)).toBe(true);
  });

  it(`${P}: pohled zepředu – deska 3000 × 25 nahoře, boky viditelné do výšky 725, lamely z 50 do 700`, () => {
    const parts = outlines('front');
    expect(box(parts.find((p) => p.name === 'deska'))).toEqual([0, 725, 3000, 750]);
    expect(box(parts.find((p) => p.name === 'bok levý'))).toEqual([0, 0, 18, 725]);
    expect(box(parts.find((p) => p.name === 'lamela 14'))).toEqual([2760, 50, 2780, 700]);
    expect(parts.some((p) => p.hidden)).toBe(false);
  });

  it(`${P}: pohled zleva – osa x je −y (čelo vpravo), bok levý zakrývá pravý`, () => {
    const parts = outlines('left');
    expect(box(parts.find((p) => p.name === 'bok levý'))).toEqual([-650, 0, -100, 725]);
    expect(parts.find((p) => p.name === 'bok pravý')?.hidden).toBe(true);
  });

  it(`${P}: sjednocení dvou čtverců se společnou hranou = jeden obdélník`, () => {
    const sq = (x: number) => [
      { x, y: 0 },
      { x: x + 1, y: 0 },
      { x: x + 1, y: 1 },
      { x, y: 1 },
    ];
    const u = unionConvex([sq(0), sq(1)]);
    expect(u).toHaveLength(1);
    expect(u[0]!.map((p) => [p.x, p.y]).sort()).toEqual(
      [
        [0, 0],
        [0, 1],
        [2, 0],
        [2, 1],
      ].sort(),
    );
  });

  it(`${P}: díl pod otvorem bližšího dílu (dřez ve výřezu desky) zůstane viditelný`, () => {
    const sq = (a: number, b: number) => [
      { x: a, y: a },
      { x: b, y: a },
      { x: b, y: b },
      { x: a, y: b },
    ];
    const base = { elementId: 'e', area: 0, box: { x0: 0, y0: 0, x1: 0, y1: 0 } };
    const deska = {
      ...base,
      partId: 'deska',
      name: 'deska',
      points: sq(0, 1000),
      holes: [sq(200, 800)],
      near: 0,
    };
    const drez = { ...base, partId: 'drez', name: 'dřez', points: sq(300, 700), holes: [], near: 50 };
    const bok = { ...base, partId: 'bok', name: 'bok', points: sq(0, 100), holes: [], near: 50 };
    const all = [deska, drez, bok];
    expect(hiddenBy(drez, all)).toBe(false);
    expect(hiddenBy(bok, all)).toBe(true);
  });

  it(`${P}: neznámý prvek a druh bez dílů = chyba s vysvětlením`, () => {
    const f = fixture();
    expect(() => elementOutline2d.run(f.model, { elementIds: ['nic'] })).toThrow(/nic neexistuje/);
    expect(() => elementOutline2d.run(f.model, { elementIds: [f.storeyId] })).toThrow();
  });
});
