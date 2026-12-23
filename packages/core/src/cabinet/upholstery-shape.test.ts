// Čalounění z vlastního tvaru modeláře (docs/STAV-calouneni.md 10): kterýkoli tvar i víc dílů, pevná míra zůstane,
// výpis počítá potah a pěnu ze skutečného tvaru, půdorys a hrubá podrobnost kreslí všechny díly.
import { beforeAll, describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { CustomTemplateDef, PartDef } from '../item-template/custom-types.ts';
import { WINGED_BACK } from '../item-template/example-upholstery-shape.ts';
import { fixture } from '../testing/fixture.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import type { UpholsteryRow } from './upholstery-rows.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';
import { upholsteryPlan } from './upholstery-section.ts';

const P = 'STAV-calouneni 10';
beforeAll(loadTestKernel);

const mm = (key: string, value: number) => ({ key, label: key, unit: 'mm' as const, default: value });
/** Šablona čalounění z dílů; převezme šířku a výšku. */
const def = (
  parts: readonly Partial<PartDef>[],
  extra: Partial<CustomTemplateDef> = {},
): CustomTemplateDef => ({
  ...{ name: 'Vlastní tvar', markPrefix: 'CA', function: 'hardware', mounts: ['upholstery'] },
  params: [mm('šířka', 600), mm('výška', 400), mm('pěna', 100)],
  takes: { width: 'šířka', height: 'výška', depth: 'pěna' },
  roles: [
    { key: 'soft', label: 'Pěna a potah' },
    { key: 'hard', label: 'Rám' },
  ],
  parts: parts.map((p, i) => ({
    ...{ id: `p${i + 1}`, name: `Díl ${i + 1}`, role: 'soft', shape: { kind: 'box' } },
    ...{ x: 0, y: 0, z: 0, dx: 'šířka', dy: 'pěna', dz: 'výška' },
    ...p,
  })),
  ...extra,
});

/** Skříň s dvířky 600 × 400 a na nich čalounění ze šablony. */
function on(definition: CustomTemplateDef, p: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.create', { ...at, width: 700, height: 600, depth: 400 });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const board = { cabinetId: id, role: 'carcass', name: 'deska', orientation: 'front' };
  f.run('cabinet.addBoard', { ...board, x: 50, y: -40, z: 100, length: 600, width: 400 });
  const host = c().boards.find((b) => b.name === 'deska')!;
  const [template] = f.run('itemTemplate.create', { definition });
  f.run('cabinet.addFitting', {
    ...{ cabinetId: id, kind: 'upholstery', host: host.id, side: 'front', part: { template }, ...p },
  });
  const row = () => cabinetFittings(c(), f.model).find((x) => x.kind === 'upholstery') as UpholsteryRow;
  return { f, id: id!, c, host, row, parts: () => cabinetCustomParts(f.model, c()) };
}
const square = (r: number) => ({ roundRect: [r, r, 20] });

describe(`${P}: čalounění z vlastního tvaru`, () => {
  const loft = (x: object = {}): PartDef['shape'] =>
    ({
      ...{ kind: 'loft', axis: 'y' },
      sections: [
        { at: 0, contour: square(300) },
        { at: 100, contour: square(200) },
      ],
      ...x,
    }) as never;
  const centre = { x: 300, z: 200 };
  const shapes: Record<string, readonly Partial<PartDef>[]> = {
    kvádr: [{}],
    'zaoblený kvádr': [{ shape: { kind: 'roundedBox', r: 20 } }],
    válec: [{ shape: { kind: 'cylinder', axis: 'y' } }],
    obrys: [
      {
        shape: {
          ...{ kind: 'extrusion', axis: 'y', fit: 'stretch' },
          contour: {
            points: [
              [0, 0],
              [6, 0],
              [3, 4],
            ],
          },
        },
      },
    ],
    přechod: [{ shape: loft(), ...centre }],
    skořepina: [{ shape: loft({ shell: { wall: 10, open: 'base' } }), ...centre }],
    rotace: [
      {
        shape: {
          ...{ kind: 'revolve', axis: 'y' },
          profile: {
            points: [
              [0, 0],
              [150, 0],
              [0, 80],
            ],
          },
        },
        ...centre,
      },
    ],
    trubka: [
      {
        shape: {
          ...{ kind: 'tube', d: 80 },
          path: [
            { x: 40, y: 40, z: 40 },
            { x: 560, y: 40, z: 40 },
          ],
        },
      },
    ],
    odečtení: [
      {},
      {
        role: 'odečíst',
        shape: { kind: 'cylinder', axis: 'y' },
        x: 200,
        y: 50,
        z: 100,
        dx: 200,
        dy: 80,
        dz: 200,
      },
    ],
    'měkký povrch': [{ shape: { kind: 'cushion', axis: 'y', pattern: 'plain', radius: 10 } }],
  };
  it.each(Object.entries(shapes))(`${P}: %s jde na desku, kreslí se a má potah i pěnu`, (_name, parts) => {
    const s = on(def(parts));
    expect(s.parts()).toHaveLength(1);
    const id = s.parts()[0]!.id;
    expect(cabinetSolids(s.f.model, s.c()).some((x) => x.boardId === id)).toBe(true);
    const line = { pen: 1 } as never;
    expect(upholsteryPlan('c', s.parts()[0]!, { line }).length).toBeGreaterThan(0);
    const r = s.row();
    expect(r.area).toBeGreaterThan(0.02);
    expect(r.volume).toBeGreaterThan(0.0005);
    expect(r.name).toMatch(/pěna.*potah [\d,]+ m²/);
  });

  it(`${P}: potah je povrch bez zad, pěna objem; styk ani překryv dílů se nepočítá dvakrát`, () => {
    const one = on(def([{}])).row();
    // 600 × 400 líc + obvod 2000 × 100.
    expect(one.area).toBeCloseTo(0.24 + 0.2, 4);
    expect(one.volume).toBeCloseTo(0.024, 5);
    const half = { dx: 'šířka / 2' };
    const touching = on(def([half, { ...half, x: 'šířka / 2' }])).row();
    expect(touching.area).toBeCloseTo(one.area, 4);
    expect(touching.volume).toBeCloseTo(one.volume, 5);
    const overlapping = on(def([{ dx: 400 }, { dx: 400, x: 200 }])).row();
    expect(overlapping.area).toBeCloseTo(one.area, 2);
    expect(overlapping.volume).toBeCloseTo(one.volume, 3);
    expect(one.name).toMatch(/vlastní tvar 600 × 400 × 100 mm, pěna 0,024 m³, potah 0,44 m² bez přídavku/);
  });

  it(`${P}: dřevěný díl není pěna ani potah a dutina skořepiny se nepotahuje`, () => {
    const s = on(
      def([
        { y: 20, dy: 80 },
        { role: 'hard', dy: 20 },
      ]),
    );
    const typeId = s.c().fittings![0]!.typeId!;
    const [wood] = s.f.run('material.create', {
      ...{ name: 'Rám dub', category: 'Dřevo', color: '#aa8855', hatchId: 'hatch.drevo' },
    });
    const ids = { cabinetId: s.id, fittingId: s.c().fittings![0]!.id };
    s.f.run('cabinet.updateFitting', { ...ids, part: { typeId, materials: { hard: wood } } });
    // Záda pěny leží na rámu: potah jen líc a boky měkké části.
    expect(s.row().area).toBeCloseTo(0.24 + 2 * 0.08, 3);
    expect(s.row().volume).toBeCloseTo(0.24 * 0.08, 5);
    const full = on(def(shapes['přechod']!)).row();
    const shell = on(def(shapes['skořepina']!)).row();
    expect(shell.area).toBeCloseTo(full.area, 3);
    expect(shell.volume).toBeLessThan(full.volume * 0.5);
  });

  it(`${P}: nepřevzatá míra zůstane pevná a tvar sedí na středu pole`, () => {
    const s = on(
      def([{}], { takes: { width: 'šířka' }, params: [mm('šířka', 300), mm('výška', 150), mm('pěna', 90)] }),
    );
    const { box } = s.parts()[0]!;
    expect([box.dx, box.dz, box.dy]).toEqual([600, 150, 90].map((v) => expect.closeTo(v, 3)));
    expect(box.z).toBeCloseTo(100 + (400 - 150) / 2, 3);
    const err = s.f.editor.execute('cabinet.updateFitting', {
      ...{ cabinetId: s.id, fittingId: s.c().fittings![0]!.id, thickness: 50 },
    });
    expect(err.ok ? '' : err.error.message).toMatch(/nemá míru tloušťky/);
  });

  it(`${P}: opěrák s křídly – půdorys má záda i obě křídla, v hrubé podrobnosti jeden obrys`, () => {
    const s = on(WINGED_BACK);
    const pen = { pen: 1 } as never;
    const [p] = s.parts();
    const x = (l: ReturnType<typeof upholsteryPlan>) =>
      l.flatMap((k) => (k.kind === 'line' ? k.points.map((q) => q.y) : []));
    const coarse = upholsteryPlan('c', p!, { line: pen });
    expect(coarse).toHaveLength(1);
    expect(Math.max(...x(coarse)) - Math.min(...x(coarse))).toBeCloseTo(80 + 160, 3);
    expect(upholsteryPlan('c', p!, { line: pen, seams: pen })).toHaveLength(3);
    // Líc a boky zad, křídla zvenku, zevnitř, shora a zpředu; styk křídla se zády potah nemá.
    expect(s.row().volume).toBeGreaterThan(0.6 * 0.4 * 0.08 * 0.9);
  });

  it(`${P}: přepnutí ze vzoru na vlastní tvar a zpět nechá potah`, () => {
    const s = on(def([{}]));
    const fittingId = s.c().fittings![0]!.id;
    const own = s.c().fittings![0]!.typeId!;
    const template = (s.f.model.itemTypes[own]!.source as { custom: string }).custom;
    const [leather] = s.f.run('material.create', {
      ...{ name: 'Kůže modrá', category: 'Ostatní', color: '#223355', hatchId: 'hatch.bez-srafy' },
    });
    const set = (part: object) => {
      s.f.run('cabinet.updateFitting', { cabinetId: s.id, fittingId, part });
      return s.f.model.itemTypes[s.c().fittings![0]!.typeId!]!.materials;
    };
    set({ template: 'upholstery-plain' });
    set({ typeId: s.c().fittings![0]!.typeId, materials: { fabric: leather } });
    expect(set({ template })['soft']).toBe(leather);
    expect(set({ template: 'upholstery-squares' })['fabric']).toBe(leather);
  });
});
