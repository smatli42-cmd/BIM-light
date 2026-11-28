import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { allWalls } from '../wall/queries.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { buildSample, findSample } from './index.ts';
import { sectionPickAt } from '../section/pick.ts';

const build = (key: string) => buildSample(findSample(key)!, sequentialIds());

describe('pokyn uživatele 2026-11-26: scéna Střechy S3 (stěny pod střechou, podkroví)', () => {
  it('střechy S3: podkroví – stěny připojené ke střeše, štíty vyšší než nadezdívka, plochy podle ČSN 73 4301', () => {
    const m = build('strechy-s3');
    const attached = allWalls(m).filter((w) => w.roofAttach);
    expect(attached).toHaveLength(7);
    const tops = attached.map((w) => wallHeight(m, w).top);
    expect(Math.max(...tops)).toBeGreaterThan(3500);
    const rooms = [...allRoomGeometry(m).values()];
    expect(rooms).toHaveLength(2);
    for (const g of rooms) {
      expect(g.state).toBe('ok');
      expect(g.attic?.lowArea).toBeGreaterThan(0);
      expect(g.area).toBeLessThan(g.floorArea);
    }
  });

  it('ukázkový dům: obvodové stěny 2.NP mají vršek ke střeše', () => {
    const m = build('dum');
    const upper = Object.values(m.storeys).find((s) => s.name === '2.NP');
    const outer = allWalls(m).filter((w) => w.storeyId === upper?.id && w.roofAttach);
    expect(outer.length).toBeGreaterThanOrEqual(4);
  });
});

describe('pokyn uživatele 2026-11-26: scéna strechy-typy-rez (typy střech, výběr v řezu)', () => {
  it('strechy-typy-rez: střecha typu R4 (krokve 240), v Řezu A vaznice před střechou, v Řezu B střecha za rovinou', () => {
    const m = build('strechy-typy-rez');
    const roof = Object.values(m.elements).find((e) => e.category === 'roof')!;
    const beam = Object.values(m.elements).find((e) => e.category === 'beam')!;
    expect(m.roofTypes[roof.typeId]?.mark).toBe('R4');
    const [a, b] = Object.values(m.sections).filter((s) => s.kind === 'section');
    // Řez A: u = y + 2000, vaznice v y = 1000.
    const z = 1000 + 1300 * Math.tan((40 * Math.PI) / 180) + 120;
    expect(sectionPickAt(m, a!, { x: 3000, y: z }, 20).slice(0, 2)).toEqual([beam.id, roof.id]);
    // Řez B před domem (u = x + 1000): rovina střechy za řezem nad nadezdívkou.
    expect(sectionPickAt(m, b!, { x: 6000, y: 2500 }, 20)[0]).toBe(roof.id);
  });
});
