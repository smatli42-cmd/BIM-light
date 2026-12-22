// Prohlubeň přechodu ve vlastní šabloně (docs/STAV-tvary-3d.md T4): vana, umyvadlo, dřez, průchozí otvor, dno,
// tloušťka stěny a chyby s cestou a návrhem.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { cutMesh, isClosedMesh, meshVolume, triangleCount, type MeshView } from '../mesh/index.ts';
import { itemTemplateLanguage } from '../queries/item-templates.ts';
import { CORNER_TUB, DOUBLE_SINK, WALL_BASIN } from '../samples/item-template-hollow.ts';
import { fixture } from '../testing/fixture.ts';
import { customItemTemplate } from './adapter.ts';
import type { CustomTemplate, CustomTemplateDef, PartShape } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { templateProfileRefs } from './profiles-used.ts';

const T = 'STAV-tvary-3d T4';
const RECT = { roundRect: [400, 300, 40] };
/** Nádoba 400 × 300 × 200 se stěnou 20 a dnem 30. */
const tub = (hollow: object = {}, x: object = {}) => ({
  kind: 'loft',
  axis: 'z',
  sections: [
    { at: 0, contour: RECT },
    { at: 200, contour: RECT },
  ],
  hollow: {
    sections: [
      { at: 200, contour: { roundRect: [360, 260, 20] } },
      { at: 30, contour: { roundRect: [360, 260, 20] } },
    ],
    ...hollow,
  },
  ...x,
});
const one = (shape: unknown): CustomTemplateDef => ({
  name: 'Zkouška',
  markPrefix: 'Z',
  params: [],
  roles: [{ key: 'body', label: 'Těleso' }],
  parts: [{ id: 'a', name: 'A', role: 'body', shape: shape as PartShape, x: 200, y: 150, z: 0 }],
});
const issues = (d: CustomTemplateDef) =>
  evaluateTemplate(d)
    .issues.map((i) => `${i.path}: ${i.message}`)
    .join('; ');
const solid = (d: CustomTemplateDef, k = 0) => {
  const e = evaluateTemplate(d);
  expect(e.issues).toEqual([]);
  const s = e.solids[k]!;
  expect(isClosedMesh(s.mesh!)).toBe(true);
  return { e, s, mesh: s.mesh! };
};
const across = (y0: number): MeshView => ({ flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y - y0 });
const level = (z0: number): MeshView => ({ flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => z0 - p.z });
const area = (w: number, h: number, r: number) => w * h - (4 - Math.PI) * r * r;

describe(`${T}: prohlubeň`, () => {
  it(`${T} / 1: jeden uzavřený plášť – objem je rozdíl hranolů, řez je tvar U, vodorovně mezikruží`, () => {
    const { mesh, s } = solid(one(tub()));
    expect(s).toMatchObject({ x: 0, y: 0, z: 0, dx: 400, dy: 300, dz: 200 });
    const expected = area(400, 300, 40) * 200 - area(360, 260, 20) * 170;
    expect(meshVolume(mesh) / expected).toBeCloseTo(1, 2);
    const u = cutMesh(mesh, across(150));
    expect(u).toHaveLength(1);
    expect(u[0]!.holes).toEqual([]);
    expect(polygonsArea(u)).toBeCloseTo(400 * 200 - 360 * 170, 0);
    const [ring] = cutMesh(mesh, level(100));
    expect(ring!.holes).toHaveLength(1);
    // Hrany: vnější a vnitřní okraj, dno a spodek.
    expect(mesh.edges.filter((e) => e[0] === e.at(-1))).toHaveLength(4);
  });

  it(`${T} / 2: zaoblení okraje a dna je v řezu; plně oblý okraj (poloměr = půl šířky) se slije`, () => {
    const { mesh } = solid(one(tub({ bottomFillet: 50 }, { rimFillet: 6 })));
    const [cut] = cutMesh(mesh, across(150));
    const at = (z: number) => cut!.outer.filter((p) => Math.abs(p.y - z) < 0.01).map((p) => p.x);
    expect(Math.min(...at(200))).toBeCloseTo(6, 3);
    expect(Math.min(...at(30))).toBeCloseTo(70, 3);
    const full = solid(one(tub({}, { rimFillet: 10 }))).mesh;
    expect(Math.max(...full.points.map((p) => p.z))).toBeCloseTo(200, 6);
    expect(cutMesh(full, across(150))).toHaveLength(1);
  });

  it(`${T} / 3: dno menší a posunuté (sklon zad vany); otvor hodně stranou nemá překlopený okraj`, () => {
    const back = [
      { at: 200, contour: { roundRect: [360, 260, 60] } },
      { at: 30, contour: { roundRect: [220, 200, 60] }, shift: [50, 0] },
    ];
    const { mesh } = solid(one(tub({ sections: back })));
    const floor = mesh.points.filter((p) => Math.abs(p.z - 30) < 1e-6).map((p) => p.x);
    expect(Math.min(...floor)).toBeCloseTo(140, 3);
    expect(Math.max(...floor)).toBeCloseTo(360, 3);
    const side = [200, 100].map((at) => ({ at, contour: { ellipse: [60, 60] }, shift: [-150, -100] }));
    const off = solid(one(tub({ sections: side }))).mesh;
    const rim = Array.from({ length: triangleCount(off) }, (_, i) =>
      off.triangles.slice(3 * i, 3 * i + 3).map((v) => off.points[v]!),
    ).filter((t) => t.every((p) => p.z === 200));
    const areas = rim.map(([a, b, c]) => ((b!.x - a!.x) * (c!.y - a!.y) - (b!.y - a!.y) * (c!.x - a!.x)) / 2);
    expect(Math.min(...areas)).toBeGreaterThan(-1e-3);
    const hole = (Math.PI * 900) / (area(400, 300, 40) - areas.reduce((x, y) => x + y, 0));
    expect(hole).toBeCloseTo(1, 1);
  });

  it(`${T} / 4: průchozí otvor (sedátko) – prstenec bez dna, zaoblený nahoře i dole`, () => {
    const ring = [200, 0].map((at) => ({ at, contour: { ellipse: [250, 180] } }));
    const { mesh } = solid(one(tub({ through: true, sections: ring }, { rimFillet: 8, baseFillet: 4 })));
    expect(cutMesh(mesh, across(150))).toHaveLength(2);
    const plain = solid(one(tub({ through: true, sections: ring }))).mesh;
    const expected = (area(400, 300, 40) - (Math.PI * 250 * 180) / 4) * 200;
    expect(meshVolume(plain) / expected).toBeCloseTo(1, 2);
    expect(meshVolume(mesh)).toBeLessThan(meshVolume(plain));
  });

  it(`${T} / 5: chyby s cestou a návrhem – přesah, tenká stěna, dno, výšky, zaoblení okraje`, () => {
    const at = (contour: object, shift = [0, 0]) =>
      issues(
        one(
          tub({
            sections: [
              { at: 200, contour },
              { at: 30, contour, shift },
            ],
          }),
        ),
      );
    const inner = { roundRect: [360, 260, 20] };
    expect(at({ roundRect: [424, 260, 20] })).toMatch(
      /parts\[0\]\.shape\.hollow\.sections\[0\]: vnitřní obrys přesahuje vnější o 12 mm – zmenši ho nebo posuň \(shift\)/,
    );
    expect(at(inner, [18, 0])).toMatch(
      /hollow\.sections\[\d\]: stěna u výšky [\d.]+ má jen [\d.]+ mm, nejméně 3 – zmenši vnitřní obrys aspoň o [\d.]+ mm/,
    );
    const floor = (z: number) =>
      issues(
        one(
          tub({
            sections: [
              { at: 200, contour: inner },
              { at: z, contour: inner },
            ],
          }),
        ),
      );
    expect(floor(1)).toMatch(
      /hollow\.sections\[1\]: dno má tloušťku jen 1 mm, nejméně 3 – posuň ho aspoň na 3/,
    );
    expect(floor(-20)).toMatch(/dno prohlubně je 20 mm pod spodkem předmětu/);
    expect(floor(250)).toMatch(/hollow\.sections\[1\]\.at: prohlubeň jde od okraje dovnitř tělesa/);
    const start = [
      { at: 180, contour: inner },
      { at: 30, contour: inner },
    ];
    expect(issues(one(tub({ sections: start })))).toMatch(
      /hollow\.sections\[0\]\.at: prohlubeň začíná u okraje přechodu – výška má být 200/,
    );
    expect(issues(one(tub({}, { rimFillet: 12 })))).toMatch(
      /hollow\.rimFillet: okraj široký 20 mm nestačí na zaoblení obou hran \(24 mm\)/,
    );
    expect(issues(one(tub({ bottomFillet: 140 })))).toMatch(
      /hollow\.bottomFillet: zaoblení 140 mm se nevejde – nejvýš \d+ mm/,
    );
    expect(issues(one(tub({ through: true })))).toMatch(
      /hollow\.sections\[1\]\.at: průchozí otvor končí u prvního obrysu přechodu – výška má být 0/,
    );
    expect(issues(one(tub({ through: true, bottomFillet: 5 })))).toMatch(/průchozí otvor nemá dno/);
    expect(issues(one(tub({ sections: [] })))).toMatch(/hollow\.sections: .*je 0 – potřeba 2 až 8/);
    expect(issues(one({ ...tub(), hollow: 5 }))).toMatch(/shape\.hollow: prohlubeň je/);
  });

  it(`${T} / 5: šikmá stěna – měří se kolmá tloušťka, ne vodorovný odstup`, () => {
    // Vnější i vnitřní stěna pod 45°: vodorovně 3 mm, kolmo jen 2,1 mm.
    const cone = (d: number, at: number) => ({ at, contour: { ellipse: [d, d] } });
    const shape = {
      kind: 'loft',
      axis: 'z',
      sections: [cone(200, 0), cone(400, 100)],
      hollow: { sections: [cone(394, 100), cone(214, 10)] },
    };
    expect(issues(one(shape))).toMatch(/stěna u výšky [\d.]+ má jen 2\.[012] mm/);
  });

  it(`${T} / 5: tloušťku hlídá i zaoblený spodek, zúžení vnějšku mezi obrysy a posunutá šikmá stěna (kontrola rozdílu)`, () => {
    const R = (w: number, d: number, r: number, at: number, shift?: number[]) => ({
      at,
      contour: { roundRect: [w, d, r] },
      ...(shift && { shift }),
    });
    const low = { baseFillet: 60, rimFillet: 0 };
    const deep = { sections: [R(380, 280, 30, 200), R(380, 280, 30, 10)] };
    expect(issues(one(tub(deep, low)))).toMatch(
      /hollow\.sections\[1\]: .*zmenši zaoblení spodku \(baseFillet\)/,
    );
    const waist = [R(400, 300, 20, 0), R(200, 300, 20, 100), R(400, 300, 20, 200)];
    const inner = { sections: [R(300, 200, 20, 200), R(300, 200, 20, 10)] };
    expect(issues(one(tub(inner, { sections: waist })))).toMatch(/vnitřní obrys přesahuje vnější o 50 mm/);
    const slope = (shift?: number[]) => {
      const sections = [R(1400, 876, 5, 100, shift), R(1400, 396, 5, 20, shift)];
      return issues(
        one(tub({ sections, wall: 6 }, { sections: [R(1700, 300, 5, 0), R(1700, 900, 5, 100)] })),
      );
    };
    expect(slope()).toMatch(/má jen 3\.8 mm/);
    expect(slope([13, 0])).toMatch(/má jen 3\.8 mm/);
  });

  it(`${T} / 6: umyvadlo, rohová vana a dvojdřez – rozměry, flex, počet trojúhelníků, odkazy v prohlubni`, () => {
    const size = (d: CustomTemplateDef) => Object.values(solid(d).e.envelope).map(Math.round);
    expect(size(WALL_BASIN)).toEqual([600, 450, 850]);
    expect(size(CORNER_TUB)).toEqual([1400, 1400, 560]);
    expect(size(DOUBLE_SINK)).toEqual([790 + 5, 460, 900]);
    for (const d of [WALL_BASIN, CORNER_TUB, DOUBLE_SINK]) {
      expect(flexTemplate(d)).toMatchObject({ ok: true, failed: [] });
      const n = evaluateTemplate(d).solids.reduce((a, s) => a + (s.mesh ? triangleCount(s.mesh) : 0), 0);
      expect(n).toBeLessThan(7000);
    }
    const prof = one(tub({ sections: [{ at: 200, contour: { profileId: 'p' } }] }));
    expect(templateProfileRefs(prof).map((r) => r.field)).toEqual([
      'parts[0].shape.hollow.sections[0].contour.profileId',
    ]);
    const text = JSON.stringify(itemTemplateLanguage.run(fixture().model, {}));
    expect(text).toMatch(/hollow \{ sections, smooth, rimFillet, bottomFillet, wall, through \}/);
  });

  it(`${T} / 7: půdorys umyvadla – obrys a okraj mísy; v hrubé jen obrys`, () => {
    const { plan } = customItemTemplate(WALL_BASIN as CustomTemplate).build({});
    expect(plan.coarse).toHaveLength(1);
    const loops = plan.medium.filter((l) => 'closed' in l && l.closed);
    expect(loops.length).toBeGreaterThanOrEqual(2);
  });
});
