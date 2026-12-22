// Přechod mezi obrysy ve vlastní šabloně (docs/STAV-tvary-3d.md T3): obrysové funkce, různé počty bodů, zaoblení
// okraje, hladký průběh, odsazení, chyby s cestou.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { cutMesh, insetRing, isClosedMesh, meshVolume, sampleRing, type MeshView } from '../mesh/index.ts';
import type { ProfileDef } from '../profile/types.ts';
import { itemTemplateEvaluate, itemTemplateLanguage } from '../queries/item-templates.ts';
import { SOAP_DISH, WC_BODY } from '../samples/item-template-loft.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { customItemTemplate } from './adapter.ts';
import { CONTOUR_FUNCTIONS } from './contour-functions.ts';
import type { CustomTemplate, CustomTemplateDef, PartShape } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { templateProfileRefs, withProfileIds } from './profiles-used.ts';
import { sheetContours } from './sheet-contour.ts';

const T = 'STAV-tvary-3d T3';
const PROFILES: Record<string, ProfileDef> = {
  ob: { id: 'ob', name: 'Obdélník', shape: { kind: 'param', form: 'rect', dims: { b: 40, h: 20 } } },
};
const loft = (sections: unknown, x: object = {}) => ({ kind: 'loft', axis: 'z', sections, ...x });
const one = (shape: unknown, extra: Record<string, unknown> = {}): CustomTemplateDef => ({
  name: 'Zkouška',
  markPrefix: 'Z',
  params: [],
  roles: [{ key: 'body', label: 'Těleso' }],
  parts: [{ id: 'a', name: 'A', role: 'body', shape: shape as PartShape, x: 0, y: 0, z: 0, ...extra }],
});
const issues = (d: CustomTemplateDef) =>
  evaluateTemplate(d, {}, PROFILES)
    .issues.map((i) => `${i.path}: ${i.message}`)
    .join('; ');
const solid = (d: CustomTemplateDef) => {
  const e = evaluateTemplate(d, {}, PROFILES);
  expect(e.issues).toEqual([]);
  const s = e.solids[0]!;
  expect(isClosedMesh(s.mesh!)).toBe(true);
  return { e, s, mesh: s.mesh! };
};
/** Svislý řez rovinou y = y0 a vodorovný řez ve výšce z0. */
const across = (y0: number): MeshView => ({ flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y - y0 });
const level = (z0: number): MeshView => ({ flat: (p) => ({ x: p.x, y: p.y }), depth: (p) => z0 - p.z });
const prism = (contour: object, x: object = {}) =>
  loft(
    [
      { at: 0, contour },
      { at: 100, contour },
    ],
    x,
  );
const square: [number, number][] = [
  [-50, -50],
  [50, -50],
  [50, 50],
  [-50, 50],
];

describe(`${T}: přechod`, () => {
  it(`${T} / 1: obrysové funkce – obálka přesně podle měr, záda „D“ v počátku, předek hranatější s exponentem`, () => {
    const box = (c: object) => solid(one(prism(c))).s;
    for (const c of [
      { roundRect: [200, 100, 20] },
      { roundRect: [200, 100, 5, 60] },
      { ellipse: [200, 100] },
      { superellipse: [200, 100, 5] },
    ])
      expect(box(c)).toMatchObject({ x: -100, y: -50, z: 0, dx: 200, dy: 100, dz: 100 });
    const d = box({ dShape: [200, 300, 120] });
    expect(d).toMatchObject({ x: -100, y: 0, dx: 200, dy: 300 });
    const volume = (c: object) => meshVolume(solid(one(prism(c))).mesh) / 100;
    expect(volume({ ellipse: [200, 100] }) / ((Math.PI * 200 * 100) / 4)).toBeCloseTo(1, 2);
    expect(volume({ roundRect: [200, 100, 20] }) / (200 * 100 - (4 - Math.PI) * 400)).toBeCloseTo(1, 3);
    expect(volume({ dShape: [200, 300, 120, 3] })).toBeGreaterThan(volume({ dShape: [200, 300, 120] }));
  });

  it(`${T} / 2: různý počet bodů – čtverec na kruh drží rohy, nekroutí se a síť je uzavřená`, () => {
    const { mesh, s } = solid(
      one(
        loft([
          { at: 0, contour: { points: square } },
          { at: 100, contour: { ellipse: [60, 60] } },
        ]),
      ),
    );
    expect(s).toMatchObject({ dx: 100, dy: 100, dz: 100 });
    for (const [x, y] of square)
      expect(mesh.points.some((p) => p.z === 0 && Math.hypot(p.x - x, p.y - y) < 1e-6)).toBe(true);
    // Uprostřed výšky je obrys mezi čtvercem a kruhem: souměrný, bez zkroucení.
    const mid = cutMesh(mesh, level(50));
    expect(mid).toHaveLength(1);
    const half = (f: (p: Vec2) => number) => Math.max(...mid[0]!.outer.map(f));
    expect(half((p) => p.x)).toBeCloseTo(40, 1);
    expect(half((p) => -p.y)).toBeCloseTo(40, 1);
    const area = polygonsArea(mid);
    expect(area).toBeGreaterThan(Math.PI * 40 * 40);
    expect(area).toBeLessThan(80 * 80);
  });

  it(`${T} / 2: převzorkování drží každý ostrý roh i malé zaoblení; počet bodů je pevný`, () => {
    const star = Array.from({ length: 10 }, (_, i) => {
      const [r, a] = [i % 2 ? 45 : 100, (i * Math.PI) / 5];
      return { x: r * Math.cos(a), y: r * Math.sin(a) };
    });
    const pts = sampleRing(star, 64);
    expect(pts).toHaveLength(64);
    for (const c of star) expect(pts.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < 1e-6)).toBe(true);
    const mesh = solid(one(prism({ roundRect: [1700, 750, 10] }))).mesh;
    const corner = mesh.points.filter((p) => p.z === 0 && p.x > 839 && p.y > 364);
    expect(corner.length).toBeGreaterThanOrEqual(5);
  });

  it(`${T} / 3: zaoblení okraje a spodku – výška i obálka drží, v řezu je oblouk; okraj se zužuje o poloměr`, () => {
    const plain = solid(one(prism({ roundRect: [200, 100, 20] }))).mesh;
    const { mesh, s } = solid(one(prism({ roundRect: [200, 100, 20] }, { rimFillet: 15, baseFillet: 5 })));
    expect(s).toMatchObject({ dx: 200, dy: 100, dz: 100 });
    expect(meshVolume(mesh)).toBeLessThan(meshVolume(plain));
    const [cut] = cutMesh(mesh, across(0));
    const half = (z: number) =>
      Math.max(...cut!.outer.filter((p) => Math.abs(p.y - z) < 0.01).map((p) => p.x));
    expect(half(100)).toBeCloseTo(85, 3);
    expect(half(85)).toBeCloseTo(100, 3);
    expect(half(0)).toBeCloseTo(95, 3);
    // Oblouk: body leží 15 mm od středu [85, 85].
    const arc = cut!.outer.filter((p) => p.x > 85.01 && p.y > 85.01);
    expect(arc.length).toBeGreaterThanOrEqual(3);
    for (const p of arc) expect(Math.hypot(p.x - 85, p.y - 85)).toBeCloseTo(15, 1);
  });

  it(`${T} / 3: rozšiřující se stěna – zaoblený okraj nezmenší šířku předmětu, zužující se naváže šikmo`, () => {
    const flare = (from: number, to: number) =>
      solid(
        one(
          loft(
            [
              { at: 0, contour: { ellipse: [from, from] } },
              { at: 60, contour: { ellipse: [to, to] } },
            ],
            { rimFillet: 8 },
          ),
        ),
      ).s;
    expect(flare(80, 140)).toMatchObject({ dx: 140, dy: 140, dz: 60 });
    expect(flare(140, 80)).toMatchObject({ dx: 140, dz: 60 });
  });

  it(`${T} / 3: zaoblení větší než roh obrysu i ostrý roh – síť zůstane uzavřená, roh se zúží na ostrý`, () => {
    for (const r of [0, 4, 15]) {
      const { mesh } = solid(one(prism({ roundRect: [200, 100, r] }, { rimFillet: 12, baseFillet: 12 })));
      const top = cutMesh(mesh, level(99.999));
      expect(polygonsArea(top)).toBeGreaterThan(170 * 70);
    }
    const sq = square.map(([x, y]) => ({ x, y }));
    expect(insetRing(sq, 51)).toBeNull();
    // Zaoblení skoro na střed = kopule.
    const dome = { ellipse: [100, 100] };
    expect(solid(one(prism(dome, { rimFillet: 49 }))).s).toMatchObject({ dx: 100, dz: 100 });
  });

  it(`${T} / 4: hladký přechod prochází obrysy bez překmitu; obrys s hranou je zlom a kreslí se`, () => {
    const at = (w: number, z: number, x: object = {}) => ({ at: z, contour: { ellipse: [w, w] }, ...x });
    const rows = [at(100, 0), at(180, 60), at(184, 120)];
    const sharp = solid(one(loft(rows))).mesh;
    const smooth = solid(one(loft(rows, { smooth: true })));
    expect(smooth.mesh.points.length).toBeGreaterThan(sharp.points.length);
    expect(smooth.s).toMatchObject({ dx: 184, dz: 120 });
    const width = (m: typeof sharp, z: number) =>
      Math.max(...cutMesh(m, level(z))[0]!.outer.map((p) => p.x)) * 2;
    expect(width(smooth.mesh, 60)).toBeCloseTo(180, 0);
    expect(width(smooth.mesh, 30)).toBeGreaterThan(width(sharp, 30) + 1);
    // Lomená stěna má u prostředního obrysu hranu sama (zlom přes 25°), hladká jen na požádání.
    const loops = (m: typeof sharp) => m.edges.filter((e) => e[0] === e.at(-1)).length;
    expect(loops(sharp)).toBe(3);
    expect(loops(smooth.mesh)).toBe(2);
    const marked = [rows[0], at(180, 60, { edge: true }), rows[2]];
    expect(loops(solid(one(loft(marked, { smooth: true }))).mesh)).toBe(3);
  });

  it(`${T} / 5: odsazení dovnitř a ven, posun obrysu, osa y a x, obrys z bodů i z profilu`, () => {
    const inner = { offset: { roundRect: [200, 100, 20] }, by: 15 };
    expect(solid(one(prism(inner))).s).toMatchObject({ dx: 170, dy: 70 });
    expect(solid(one(prism({ ...inner, by: -10 }))).s).toMatchObject({ dx: 220, dy: 120 });
    const shifted = loft([
      { at: 0, contour: { ellipse: [100, 60] } },
      { at: 50, contour: { ellipse: [100, 60] }, shift: [0, 25] },
    ]);
    expect(solid(one(shifted)).s).toMatchObject({ y: -30, dy: 85 });
    expect(solid(one({ ...shifted, axis: 'y' })).s).toMatchObject({ y: 0, dy: 50, dz: 85, dx: 100 });
    expect(solid(one({ ...shifted, axis: 'x' })).s).toMatchObject({ x: 0, dx: 50, dy: 100, dz: 85 });
    const prof = solid(one(prism({ profileId: 'ob' })));
    expect(prof.s).toMatchObject({ x: 0, y: 0, dx: 40, dy: 20 });
    // Klesající výšky dají totéž těleso.
    const down = loft([
      { at: 100, contour: { ellipse: [100, 60] } },
      { at: 0, contour: { ellipse: [40, 40] } },
    ]);
    expect(meshVolume(solid(one(down)).mesh)).toBeGreaterThan(0);
  });

  it(`${T} / 5: profil a obrys z výkresu uvnitř přechodu – odkazy, přepis id, převod $sheet na body`, () => {
    const d = one(prism({ offset: { profileId: 'ob' }, by: 2 }));
    expect(templateProfileRefs(d)[0]).toEqual({
      field: 'parts[0].shape.sections[0].contour.offset.profileId',
      id: 'ob',
    });
    expect(templateProfileRefs(withProfileIds(d, new Map([['ob', 'nov']]))).map((r) => r.id)).toEqual([
      'nov',
      'nov',
    ]);
    const sheet = { points: square.map(([x, y]) => ({ x: x + 50, y: y + 50 })), bulges: [0.2, 0, 0, 0] };
    const { def } = sheetContours(one(prism(sheet)));
    expect(def.parts[0]!.shape).toMatchObject({
      sections: [
        {
          contour: {
            points: [
              [0, 100],
              [100, 100],
              [100, 0],
              [0, 0],
            ],
            bulges: [-0.2, 0, 0, 0],
          },
        },
        {},
      ],
    });
  });

  it(`${T} / 6: chyby s cestou a návrhem – hodnoty funkce, zaoblení, pořadí výšek, počet obrysů, odsazení, výřez`, () => {
    const c = { ellipse: [100, 60] };
    expect(issues(one(prism({ roundRect: [200, 100, 60] })))).toMatch(
      /parts\[0\]\.shape\.sections\[0\]\.contour\.roundRect\[2\]: zaoblení rohů 60 – nejvýš 50/,
    );
    expect(issues(one(prism({ roundRect: [200, 100] })))).toMatch(/contour\.roundRect: roundRect je \[šířka/);
    expect(issues(one(prism({ dShape: [100, 80, 90] })))).toMatch(/dShape\[2\]: rovné boky 90/);
    expect(issues(one(prism({ superellipse: [100, 80, 0.5] })))).toMatch(/superellipse\[2\]: exponent/);
    expect(issues(one(prism({ ellipse: [0, 80] })))).toMatch(
      /ellipse\[0\]: šířka obrysu 0 – musí být kladná/,
    );
    expect(issues(one(prism({ kruh: 5 })))).toMatch(/contour/);
    expect(issues(one(prism({ offset: c, by: 40 })))).toMatch(
      /contour\.by: odsazení 40 mm se do obrysu nevejde/,
    );
    expect(issues(one(prism(c, { rimFillet: 40 })))).toMatch(
      /shape\.rimFillet: zaoblení 40 mm se nevejde – nejvýš \d+ mm/,
    );
    expect(issues(one(prism(c, { rimFillet: 60, baseFillet: 50 })))).toMatch(
      /je víc než výška přechodu 100 mm/,
    );
    expect(issues(one(prism(c, { segments: 8 })))).toMatch(
      /shape\.segments: počet dílků 8 – celé číslo 16…128/,
    );
    expect(issues(one(loft([{ at: 0, contour: c }])))).toMatch(/shape\.sections: .*je 1 – potřeba 2 až 8/);
    const order = [0, 50, 40].map((at) => ({ at, contour: c }));
    expect(issues(one(loft(order)))).toMatch(
      /sections\[2\]\.at: výška 40 – obrysy musí jít po ose jedním směrem/,
    );
    expect(issues(one(prism(c), { role: 'výřez' }))).toMatch(/výřez umí kvádr/);
    const handle = { ...one(prism(c)), mounts: ['front'], function: 'hardware' } as CustomTemplateDef;
    expect(issues(handle)).toMatch(/úchytka čela/);
  });

  it(`${T} / 7: tělo WC a mýdlenka – rozměry, flex, evaluate jen počítá trojúhelníky, popis jazyka tvar zná`, () => {
    const f = fixture();
    const wc = evaluateTemplate(WC_BODY);
    expect(wc.issues).toEqual([]);
    expect(wc.envelope).toMatchObject({ w: 360, h: 420 });
    expect(wc.envelope.d).toBeCloseTo(530, 6);
    for (const d of [WC_BODY, SOAP_DISH]) expect(flexTemplate(d)).toMatchObject({ ok: true, failed: [] });
    const r = itemTemplateEvaluate.run(f.model, { definition: WC_BODY }) as {
      parts: { triangles?: number }[];
    };
    expect(r.parts[0]).toMatchObject({ kind: 'loft', triangles: expect.any(Number) as number });
    expect(r.parts[0]).not.toHaveProperty('mesh');
    expect(r.parts.reduce((a, p) => a + (p.triangles ?? 0), 0)).toBeLessThan(8000);
    const text = JSON.stringify(itemTemplateLanguage.run(f.model, {}));
    expect(text).toMatch(/kind: \\"loft\\"/);
    for (const k of Object.keys(CONTOUR_FUNCTIONS)) expect(text).toContain(`{ ${k}: [`);
  });

  it(`${T} / 5, 6: odsazení za šířku krčku nejde, překlep v obrysu poradí, chyba přechodu nechce rozměry (kontrola rozdílu)`, () => {
    // Činka: dva čtverce 100 × 100 spojené krčkem širokým 10.
    const points = [
      ...[
        [0, 0],
        [100, 0],
        [100, 45],
        [200, 45],
        [200, 0],
        [300, 0],
      ],
      ...[
        [300, 100],
        [200, 100],
        [200, 55],
        [100, 55],
        [100, 100],
        [0, 100],
      ],
    ];
    const by = (d: number) => issues(one(prism({ offset: { points }, by: d })));
    expect(by(4)).toBe('');
    for (const d of [6, 20]) expect(by(d)).toMatch(/contour\.by: odsazení \d+ mm se do obrysu nevejde/);
    expect(issues(one(prism({ roundrect: [100, 50, 5] })))).toMatch(
      /contour: neznámý obrys „roundrect“ – myslel jste „roundRect“\?/,
    );
    expect(issues(one(prism({ ellipse: [100, 50] }, { segments: 200 })))).not.toMatch(/dx|dy|dz/);
  });

  it(`${T} / 4: hrana obrysu na začátku zaoblení zůstane vidět`, () => {
    const contour = { ellipse: [200, 200] };
    const { mesh } = solid(
      one(
        loft(
          [
            { at: 0, contour },
            { at: 90, contour, edge: true },
            { at: 100, contour },
          ],
          { rimFillet: 10 },
        ),
      ),
    );
    const z = (i: number) => mesh.points[i]!.z;
    expect(mesh.edges.some((e) => e.every((i) => Math.abs(z(i) - 90) < 1e-6))).toBe(true);
  });

  it(`${T} / 7: půdorys WC – hrubá jeden obrys, střední i hrana poklopu; obrys je proti směru a souměrný`, () => {
    const { plan } = customItemTemplate(WC_BODY as CustomTemplate).build({});
    expect(plan.coarse).toHaveLength(1);
    const [o] = plan.coarse;
    if (!o || !('points' in o)) throw new Error('chybí obrys');
    expect(Math.abs(signedArea(o.points))).toBeGreaterThan(330 * 480);
    const xs = o.points.map((p) => p.x);
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(360, 1);
    expect(plan.medium.length).toBeGreaterThan(1);
  });
});
