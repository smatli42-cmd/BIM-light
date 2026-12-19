// Obrysy dílů pro pdf_compare po testu obslužného pultu (fronta-nalezu-2 PK-2, PK-10, PM5-11, PM5-12):
// půdorys v soustavě světa, jména dílů (ohýbaná deska, lamely, profil, díly šablony předmětu), id nového
// dílce z cabinet.addBoard a viditelné kusy dílu zakrytého lamelami.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { elementOutline2d } from '../queries/element-outline2d.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { pm4Counter } from './test-counter.ts';

const P = 'fronta-nalezu-2';
type Part = {
  partId: string;
  name: string;
  hidden?: boolean;
  box: { x0: number; y0: number; x1: number; y1: number };
  visible?: { pieces?: unknown[] };
};
type Out = { axes: string; elements: { parts: Part[] }[] };
const run = (f: Fixture, ids: string[], view = 'plan', axes?: string) =>
  elementOutline2d.run(f.model, {
    elementIds: ids,
    view: view as 'plan',
    ...(axes ? { axes: axes as 'world' } : {}),
  }) as Out;
const box = (p: Part | undefined) => p && [p.box.x0, p.box.y0, p.box.x1, p.box.y1];

/** Stolek 1000 × 500: deska a dvě nohy 50 × 50 vzadu. */
const STOLEK: CustomTemplateDef = {
  name: 'Stolek PK',
  markPrefix: 'SP',
  function: 'furniture',
  mounts: ['free'],
  params: [{ key: 'š', label: 'Šířka', unit: 'mm', default: 1000, min: 500, max: 2000 }],
  roles: [{ key: 'top', label: 'Deska' }],
  parts: [
    {
      id: 'd',
      name: 'Deska stolku',
      role: 'top',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: '700', dx: 'š', dy: '500', dz: '30' },
    },
    {
      id: 'n',
      name: 'Noha',
      role: 'top',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: '0', dx: '50', dy: '50', dz: '700' },
    },
  ],
};

describe(`${P}: obrysy dílů pro pdf_compare (PK)`, () => {
  it(`${P} PK-2: půdorys natočené skříně v soustavě světa (výchozí), místní osy jen na přání`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(1000, 2000),
      angle: 90,
      ...{ width: 800, height: 720, depth: 500, plinth: 0, shelves: 0, doors: 0 },
    });
    const world = run(f, [id as string]);
    expect(world.axes).toBe('world');
    const all = world.elements[0]!.parts.filter((p) => !p.hidden);
    const xs = all.flatMap((p) => [p.box.x0, p.box.x1]);
    const ys = all.flatMap((p) => [p.box.y0, p.box.y1]);
    // Šířka po ose +y světa od bodu 1000 / 2000, hloubka dozadu = k −x.
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([
      500, 1000, 2000, 2800,
    ]);
    const local = run(f, [id as string], 'plan', 'element');
    expect(local.axes).toBe('element');
    expect(Math.min(...local.elements[0]!.parts.map((p) => p.box.x0))).toBe(0);
  });

  it(`${P} PK-2 / PK-10: předmět ze šablony – díly v kladných souřadnicích světa a se jmény ze šablony`, () => {
    const f = fixture();
    const [tpl] = f.run('itemTemplate.create', { definition: STOLEK });
    f.run('item.place', { template: tpl, storeyId: f.storeyId, point: vec(3000, 1000) });
    const item = Object.keys(f.model.items)[0] as string;
    const parts = run(f, [item]).elements[0]!.parts;
    expect(parts.map((p) => p.name)).toEqual(['Deska stolku', 'Noha']);
    // Bod = střed zadní hrany, čelo k −y: deska 2500…3500 × 500…1000.
    expect(box(parts[0])).toEqual([2500, 500, 3500, 1000]);
  });

  it(`${P} PK-10: cabinet.addBoard vrátí id nového dílce; ohýbaná deska, lamely a profil mají jména`, () => {
    const f = fixture();
    const id = pm4Counter(f);
    const made = f.run('cabinet.addBoard', {
      cabinetId: id,
      role: 'carcass',
      name: 'police PK',
      orientation: 'flat',
      ...{ x: 100, y: 100, z: 300, length: 500, width: 400 },
    });
    const c = f.model.cabinets[id] as Cabinet;
    expect(made).toEqual([c.boards.at(-1)!.id]);
    f.run('cabinet.addProfilePart', {
      cabinetId: id,
      template: 'sokl-tvarovany',
      name: 'sokl',
      sides: ['front'],
      z: 0,
    });
    const names = run(f, [id], 'front').elements[0]!.parts.map((p) => p.name);
    expect(names).toContain('police PK');
    expect(names).toContain('sokl');
    expect(names.some((n) => n.startsWith('prof:'))).toBe(false);
  });

  it(`${P} PM5-12: panel za lamelami – viditelné kusy mezi lamelami jako pieces, ne jen největší kus`, () => {
    const f = fixture();
    const id = pm4Counter(f);
    f.run('cabinet.addBoard', {
      cabinetId: id,
      role: 'carcass',
      name: 'panel',
      orientation: 'front',
      ...{ x: 150, y: 0, z: 100, length: 650, width: 500, thickness: 18 },
    });
    const panel = run(f, [id], 'front').elements[0]!.parts.find((p) => p.name === 'panel')!;
    // Lamely 1–4 (x 160, 360, 560, 760; šířka 20) rozdělí panel 150…800 na 5 svislých pruhů.
    expect(panel.visible?.pieces).toHaveLength(5);
  });
});
