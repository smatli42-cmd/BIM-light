// Šablony sprchy, zástěny a baterií (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z2; akceptační list
// STAV-zarizovaci-predmety Z2): výchozí míry z návrhu, tvar v celém rozsahu měr, volby zástěny a baterie, značky.
import { describe, expect, it } from 'vitest';
import type { ItemParams, ItemTemplateId } from '../types.ts';
import { TEMPLATES } from './index.ts';
import { fullParams } from './spec.ts';

const T = 'navrh-zarizovaci-predmety 4';
const IDS = [
  ...(['shower', 'showerTray', 'showerScreen'] as const),
  ...(['tapWall', 'tapConcealed', 'tapDeck'] as const),
] as const satisfies readonly ItemTemplateId[];
const params = (id: ItemTemplateId, p: ItemParams = {}) => ({ ...fullParams(TEMPLATES[id]), ...p });
const build = (id: ItemTemplateId, p: ItemParams = {}) => TEMPLATES[id].build(params(id, p));
const names = (id: ItemTemplateId, p: ItemParams = {}) => build(id, p).boxes.map((b) => b.name);
const part = (id: ItemTemplateId, name: string, p: ItemParams = {}) => {
  const b = build(id, p).boxes.find((x) => x.name === name);
  if (!b) throw new Error(`${id}: chybí díl ${name}, má ${names(id, p).join(', ')}`);
  return b;
};
const near = (v: number) => expect.closeTo(v, 1) as number;
const ALLOWED = /širší než sprcha|delší než šířka|hlavice musí být|musí zbýt pevný díl/;

describe(`${T}: sprcha a baterie`, () => {
  it(`${T}: sprcha se žlabem 900 × 1 200, žlab 750, sklo 8 × 1 200 × 2 000, baterie 1 100 a hlavice 2 050`, () => {
    const s = build('shower');
    expect([s.width, s.depth]).toEqual([900, 1200]);
    expect(part('shower', 'Rošt žlabu').dx).toBe(750);
    const glass = part('shower', 'Sklo zástěny');
    expect([glass.x, glass.dx, glass.dy, glass.z + glass.dz]).toEqual([892, 8, 1200, 2000]);
    const tap = part('shower', 'Baterie');
    // Na boční stěně 600 od rohu.
    expect([tap.y + tap.dy / 2, tap.z + tap.dz / 2]).toEqual([near(600), near(1100)]);
    expect(tap.x).toBeLessThan(60);
    expect(part('shower', 'Hlavová sprcha').z).toBeCloseTo(2050, 1);
  });

  it(`${T}: vanička 900 × 900 má dno, výpust a stejnou zástěnu i baterii`, () => {
    const s = build('showerTray');
    expect([s.width, s.depth]).toEqual([900, 900]);
    expect(names('showerTray')).toEqual(
      expect.arrayContaining(['Sprchová vanička', 'Výpust', 'Sklo zástěny', 'Baterie', 'Hlavová sprcha']),
    );
    expect(names('shower')).not.toContain('Sprchová vanička');
  });

  it(`${T}: zástěna pevná, s dveřmi, nebo žádná; šířka dveří a výška platí`, () => {
    const p = { pane: 'S dveřmi', door: 700, height: 2100 };
    expect(part('shower', 'Dveře zástěny', p)).toMatchObject({ dx: 700, x: 192 });
    expect(part('shower', 'Přední pevný díl', p).dx).toBe(192);
    expect(part('shower', 'Sklo zástěny', p).dz + 6).toBe(2100);
    expect(names('shower', p)).not.toContain('Vzpěra zástěny');
    expect(names('shower')).toContain('Vzpěra zástěny');
    expect(names('shower', { pane: 'Bez' }).some((n) => /zástěn|Profil/.test(n ?? ''))).toBe(false);
    expect(TEMPLATES.shower.check(params('shower', { pane: 'S dveřmi', door: 1000 }))).toMatch(/širší/);
  });

  it(`${T}: baterie sprchy je na boční stěně, na zadní, nebo žádná`, () => {
    const back = part('shower', 'Baterie', { tap: 'Zadní' });
    expect([back.x + back.dx / 2, back.dy < 60]).toEqual([near(450), true]);
    expect(names('shower', { tap: 'Bez' })).not.toContain('Baterie');
  });

  it(`${T}: samostatná zástěna 1 200 × 2 000 kolmo ke stěně, pevná i s dveřmi`, () => {
    const s = build('showerScreen');
    expect([s.width, s.depth, s.height]).toEqual([8, 1200, 2000]);
    expect(part('showerScreen', 'Dveře zástěny', { pane: 'S dveřmi' })).toMatchObject({ y: 600, dy: 600 });
    expect(part('showerScreen', 'Sklo zástěny', { pane: 'S dveřmi' }).dy).toBe(580);
  });

  it(`${T}: baterie na stěnu a podomítková mají osu 1 100, s hlavicí 2 050, bez ní výtok`, () => {
    expect(names('tapWall')).toContain('Výtok');
    expect(names('tapWall', { shower: 1 })).toEqual(expect.arrayContaining(['Tyč sprchy', 'Hlavová sprcha']));
    expect(names('tapWall', { shower: 1 })).not.toContain('Výtok');
    const body = part('tapWall', 'Baterie');
    expect(body.z + body.dz / 2).toBeCloseTo(1100, 1);
    expect(part('tapConcealed', 'Hlavová sprcha').z).toBeCloseTo(2050, 1);
    expect(names('tapConcealed', { shower: 0 })).toEqual(['Krycí deska', 'Páka', 'Výtok']);
  });

  it(`${T}: stojánková baterie má otvor ø 35 v desce`, () => {
    expect(build('tapDeck').cuts).toMatchObject([{ shape: 'circle', dx: 35, dy: 35 }]);
  });

  it(`${T}: baterie je v IFC IfcValve FAUCET, sprcha IfcSanitaryTerminal SHOWER`, () => {
    for (const id of ['tapWall', 'tapConcealed', 'tapDeck'] as const)
      expect(TEMPLATES[id]).toMatchObject({ ifcClass: 'IfcValve', ifcPredefined: 'FAUCET' });
    expect(TEMPLATES.shower).toMatchObject({ ifcPredefined: 'SHOWER', function: 'fixture' });
  });

  for (const id of IDS)
    it(`${T}: ${TEMPLATES[id].name} – tvar vyjde v krajních mírách a volbách, značka přibývá s podrobností`, () => {
      const t = TEMPLATES[id];
      const ends = t.params.flatMap((x): ItemParams[] =>
        x.options
          ? x.options.map((o) => ({ [x.key]: o }))
          : x.unit === 'ano/ne'
            ? [{ [x.key]: 0 }, { [x.key]: 1 }]
            : [{ [x.key]: x.min! }, { [x.key]: x.max! }],
      );
      const doors = t.params.some((x) => x.key === 'door')
        ? ends.map((e) => ({ pane: 'S dveřmi', ...e }))
        : [];
      for (const p of [{}, ...ends, ...doors]) {
        const problem = t.check(params(id, p));
        if (problem) expect(problem, JSON.stringify(p)).toMatch(ALLOWED);
        else {
          const s = build(id, p);
          expect(s.boxes.length, JSON.stringify(p)).toBeGreaterThan(0);
          for (const b of s.boxes)
            expect(b.dx > 0 && b.dy > 0 && b.dz > 0, `${JSON.stringify(p)} ${b.name}`).toBe(true);
          expect(s.plan.coarse.length).toBeGreaterThan(0);
          expect(s.plan.fine.length).toBeGreaterThanOrEqual(s.plan.coarse.length);
        }
      }
    }, 30_000);
});

const T5 = 'navrh-zarizovaci-predmety, maketa Pohled na sprchu';
describe(`${T5}: ruční sprcha`, () => {
  const mid = (b: { x: number; y: number; dx: number; dy: number }) => [b.x + b.dx / 2, b.y + b.dy / 2];

  it(`${T5}: sprcha má ruční sprchu 1 590 až 1 750 vpravo od osy a hadici k baterii, jde vypnout`, () => {
    const hand = part('shower', 'Ruční sprcha', { tap: 'Zadní' });
    expect([hand.z, hand.z + hand.dz, mid(hand)[0]]).toEqual([near(1590), near(1750), near(535)]);
    const hose = part('shower', 'Hadice sprchy', { tap: 'Zadní' });
    expect(hose.z).toBeLessThan(1130);
    expect(hose.z + hose.dz).toBeGreaterThan(1580);
    // Na boční stěně vlevo je vpravo blíž k rohu.
    expect(mid(part('shower', 'Ruční sprcha'))[1]).toBeCloseTo(515, 1);
    for (const p of [{ hand: 0 }, { tap: 'Bez' }])
      expect(names('showerTray', p)).not.toEqual(expect.arrayContaining(['Ruční sprcha']));
  });

  it(`${T5}: pod nízkou hlavicí se ruční sprcha sníží, baterie na stěnu ji má na přání`, () => {
    const low = part('shower', 'Ruční sprcha', { axis: 1400, head: 1900 });
    expect(low.z + low.dz).toBeLessThan(1900);
    expect(names('tapWall')).not.toContain('Ruční sprcha');
    expect(names('tapWall', { hand: 1 })).toEqual(expect.arrayContaining(['Ruční sprcha', 'Hadice sprchy']));
  });
});
