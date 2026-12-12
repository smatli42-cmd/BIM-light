// Kóty na předmět v pohledu / řezu (zadání koordinátora 2026-12-12: promítnuté hrany předmětu běžně
// přichytitelné; STAV-predmety P2 1).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { resolveSectionSnap, sectionSnapEdges } from '../section/snap.ts';
import { fixture } from '../testing/fixture.ts';

const N = 'STAV-predmety P2 1';

describe(N, () => {
  it(`${N}: roh průmětu židle v pohledu (horní hrana opěradla u = 275, z = 850) se přichytí`, () => {
    const f = fixture();
    f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(0, 0) });
    const [sid] = f.run('section.create', {
      start: vec(-500, -1000),
      end: vec(1500, -1000),
      direction: 'left',
    });
    const s = f.model.sections[sid!]!;
    const r = resolveSectionSnap(sectionSnapEdges(f.model, s), { x: 279, y: 846 }, 10);
    expect(r.snapped).toBe(true);
    expect(r.point).toEqual({ x: 275, y: 850 });
    expect(r.label).toMatch(/Židle/);
  });

  it(`${N}: řezaná hrana židle v řezu se přichytí`, () => {
    const f = fixture();
    f.run('item.place', { template: 'chair', storeyId: f.storeyId, point: vec(0, 0) });
    const [sid] = f.run('section.create', {
      start: vec(-500, -200),
      end: vec(1500, -200),
      direction: 'left',
      kind: 'section',
    });
    const s = f.model.sections[sid!]!;
    const owners = new Set(sectionSnapEdges(f.model, s).map((e) => e.label));
    expect([...owners].some((l) => /Židle/.test(l))).toBe(true);
  });
});
