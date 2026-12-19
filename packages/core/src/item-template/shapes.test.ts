// Tvary dílů PS3 (navrh-p2b-sablony 4.2, 8): válec, vytažený obrys (natažený / přesný, z profilu), profil po
// dráze, výřez kruhem a obrysem; chyby s cestou.
import { describe, expect, it } from 'vitest';
import type { ProfileDef } from '../profile/types.ts';
import { ARMCHAIR, GROMMET, OCTAGON_TRAY, ROUND_TABLE, tubeTable } from '../samples/item-template-shapes.ts';
import { customItemTemplate } from './adapter.ts';
import type { CustomTemplate, CustomTemplateDef, PartDef } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';

const P = 'navrh-p2b-sablony PS3';
const TUBE: ProfileDef = {
  id: 'tr',
  name: 'Trubka ø 25',
  shape: { kind: 'param', form: 'tube', dims: { d: 25, t: 1.5 } },
};
const RECT: ProfileDef = {
  id: 'ob',
  name: 'Obdélník',
  shape: { kind: 'param', form: 'rect', dims: { b: 40, h: 20 } },
};
const PROFILES = { tr: TUBE, ob: RECT };

const one = (part: Partial<PartDef>): CustomTemplateDef => ({
  name: 'Zkouška',
  markPrefix: 'Z',
  params: [],
  roles: [{ key: 'body', label: 'Těleso' }],
  parts: [{ id: 'a', name: 'A', role: 'body', shape: { kind: 'box' }, x: '0', y: '0', z: '0', ...part }],
});
const messages = (d: CustomTemplateDef) =>
  evaluateTemplate(d, {}, PROFILES).issues.map((i) => `${i.path}: ${i.message}`);

describe(`${P}: tvary dílů`, () => {
  it(`${P} / 1: válec osa z – 24 stěn vepsaných do kvádru, průměr = kratší strana, půdorys kruh`, () => {
    const e = evaluateTemplate(ROUND_TABLE, {});
    expect(e.issues).toEqual([]);
    const leg = e.solids.find((s) => s.part === 'n')!;
    expect(leg).toMatchObject({ kind: 'cylinder', axis: 'z', x: 410, dx: 80, dz: 710 });
    expect(leg.pieces?.[0]?.a).toHaveLength(24);
    expect(e.solids.find((s) => s.part === 'd')!.pieces?.[0]?.a).toHaveLength(48);
    const r = Math.hypot(leg.pieces![0]!.a[0]!.x - 450, leg.pieces![0]!.a[0]!.y - 450);
    expect(r).toBeCloseTo(40, 6);
    const shape = customItemTemplate(ROUND_TABLE as CustomTemplate).build({});
    expect(shape.plan.medium.some((s) => 'points' in s && s.points.length === 48)).toBe(true);
  });

  it(`${P} / 1: ležící válec (osa x) a počet stěn mimo 8–64 je chyba`, () => {
    const lying = one({ shape: { kind: 'cylinder', axis: 'x', sides: 12 }, dx: '1000', dy: '30', dz: '30' });
    const s = evaluateTemplate(lying, {}).solids[0]!;
    expect(s.pieces?.[0]?.a.every((q) => q.x === 0)).toBe(true);
    expect(s.pieces?.[0]?.b.every((q) => q.x === 1000)).toBe(true);
    const bad = one({ shape: { kind: 'cylinder', axis: 'z', sides: 4 }, dx: '30', dy: '30', dz: '30' });
    expect(messages(bad).join()).toMatch(/parts\[0\]\.shape\.sides: počet stěn 4/);
  });

  it(`${P} / 2: obrys natažený do dílu (bok křesla) – vyšší křeslo = vyšší bok, L = víc konvexních kusů`, () => {
    const low = evaluateTemplate(ARMCHAIR, {}).solids.filter((s) => s.part === 'b');
    expect(low).toHaveLength(2);
    expect(low[0]).toMatchObject({ x: 0, y: 0, dx: 80, dy: 800, dz: 750 });
    expect(low[0]!.pieces!.length).toBeGreaterThan(1);
    expect(low[1]).toMatchObject({ x: 720, dx: 80 });
    const high = evaluateTemplate(ARMCHAIR, { výška: 900 }).solids.find((s) => s.part === 'b')!;
    expect(high.dz).toBe(900);
    // Opěrka ruky ve 2/3 výšky (6 z 9) se natáhne s výškou.
    expect(Math.max(...high.pieces!.flatMap((p) => p.a.filter((q) => q.y > 700).map((q) => q.z)))).toBe(600);
  });

  it(`${P} / 3: obrys přesně (vzorce v mm) a z profilu knihovny; obálka z obrysu`, () => {
    const exact = one({
      shape: {
        kind: 'extrusion',
        axis: 'z',
        fit: 'exact',
        contour: {
          points: [
            [0, 0],
            ['2*100', 0],
            [0, 150],
          ],
        },
      },
      x: '10',
      dz: '20',
    });
    const s = evaluateTemplate(exact, {}).solids[0]!;
    expect(s).toMatchObject({ x: 10, dx: 200, dy: 150, dz: 20 });
    expect(s.outline).toHaveLength(3);
    const prof = one({
      shape: { kind: 'extrusion', axis: 'y', fit: 'exact', contour: { profileId: 'ob' } },
      dy: '500',
    });
    expect(evaluateTemplate(prof, {}, PROFILES).solids[0]).toMatchObject({ dx: 40, dy: 500, dz: 20 });
  });

  it(`${P} / 3: chyby obrysu s cestou – málo bodů, nulová plocha, křížení, neznámý profil`, () => {
    const ext = (contour: unknown) =>
      messages(
        one({ shape: { kind: 'extrusion', axis: 'z', fit: 'exact', contour } as never, dz: '10' }),
      ).join();
    expect(
      ext({
        points: [
          [0, 0],
          [1, 0],
        ],
      }),
    ).toMatch(/parts\[0\]\.shape\.contour\.points: obrys potřebuje aspoň 3/);
    expect(
      ext({
        points: [
          [0, 0],
          [10, 0],
          [20, 0],
        ],
      }),
    ).toMatch(/nulovou plochu/);
    expect(
      ext({
        points: [
          [0, 0],
          [10, 10],
          [10, 0],
          [0, 10],
        ],
      }),
    ).toMatch(/kříží/);
    expect(ext({ profileId: 'nic' })).toMatch(/contour\.profileId: profil nic v projektu není/);
  });

  it(`${P} / 4: noha z trubky po dráze se vzorci, stejný výpočet jako profilový dílec`, () => {
    const d = tubeTable('tr');
    const e = evaluateTemplate(d, {}, PROFILES);
    expect(e.issues).toEqual([]);
    const legs = e.solids.filter((s) => s.part === 'n');
    expect(legs).toHaveLength(4);
    expect(legs[0]).toMatchObject({ kind: 'pathProfile' });
    expect(legs[0]!.dz).toBeCloseTo(425, 6);
    expect(legs[0]!.dx).toBeCloseTo(25, 1);
    expect(evaluateTemplate(d, { výška: 600 }, PROFILES).solids.find((s) => s.part === 'n')!.dz).toBeCloseTo(
      575,
      6,
    );
    expect(messages(tubeTable('nic')).join()).toMatch(/parts\[1\]\.shape\.profileId: profil nic/);
    const odd = tubeTable('tr');
    const bad = {
      ...odd,
      parts: odd.parts.map((p) =>
        p.id === 'n' ? { ...p, shape: { ...p.shape, closed: 'ano', roll: null } } : p,
      ),
    } as never;
    expect(messages(bad).join()).toMatch(/shape\.closed: uzavřená dráha.*shape\.roll: natočení/);
  });

  it(`${P} / 5: výřez válcem = kruh, obrysem = mnohoúhelník; jiná osa u výřezu je chyba`, () => {
    const g = customItemTemplate(GROMMET as CustomTemplate).build({});
    expect(g.cuts?.[0]).toMatchObject({ shape: 'circle', dx: 60, dy: 60, x: 5, z: -40 });
    const t = customItemTemplate(OCTAGON_TRAY as CustomTemplate).build({});
    expect(t.cuts?.[0]).toMatchObject({ shape: 'polygon', x: 20, dx: 360 });
    expect(t.cuts?.[0]?.points).toHaveLength(8);
    const side = {
      ...GROMMET,
      parts: GROMMET.parts.map((p) =>
        p.id === 'v' ? { ...p, shape: { kind: 'cylinder', axis: 'x' } as const } : p,
      ),
    };
    expect(messages(side).join()).toMatch(/parts\[1\]\.shape\.kind: výřez umí kvádr, válec a obrys s osou z/);
  });
});
