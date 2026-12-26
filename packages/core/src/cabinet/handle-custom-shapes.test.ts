// Úchytka z AI z rotace, trubky a s odečteným dílem (menu nábytku E7 bod 5): poloha, rozměry, výpis, 3D i otevření.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { CustomTemplateDef, PartDef } from '../item-template/custom-types.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import { cabinetFittings } from './handles.ts';
import { openCabinetSolids } from './open.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'maketa-menu-nabytku 5 / E7';
const handle = (name: string, parts: PartDef[]): CustomTemplateDef => ({
  ...{ name, markPrefix: 'UC', function: 'hardware', mounts: ['front'], params: [], parts },
  roles: [{ key: 'metal', label: 'Kov' }],
});
/** Soustružený knoflík ø 32, odstup 25. */
const KNOB = handle('Knoflík', [
  {
    ...{ id: 'k', name: 'Knoflík', role: 'metal', x: '16', y: '16', z: '0' },
    shape: { kind: 'revolve', axis: 'z', profile: { points: [[0, 0], [8, 0], [8, 12], [16, 25], [0, 25]] } }, // prettier-ignore
  },
]);
/** Ohnutá trubka ø 10 délky 170, odstup 40. */
const TUBE = handle('Trubka', [
  {
    ...{ id: 't', name: 'Trubka', role: 'metal', x: '5', y: '5', z: '0' },
    shape: {
      ...{ kind: 'tube', d: 10, bend: 20 },
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 35 },
        { x: 0, y: 160, z: 35 },
        { x: 0, y: 160, z: 0 },
      ],
    },
  },
]);
/** Deska 60 × 120 × 12 s průchozím otvorem. */
const VOID = handle('Mušle', [
  {
    ...{ id: 'a', name: 'Deska', role: 'metal', shape: { kind: 'box' } },
    ...{ x: '0', y: '0', z: '0', dx: '60', dy: '120', dz: '12' },
  },
  {
    ...{ id: 'o', name: 'Otvor', role: 'odečíst', shape: { kind: 'cylinder', axis: 'z' } },
    ...{ x: '15', y: '45', z: '-1', dx: '30', dy: '30', dz: '14' },
  },
]);

function door(definition: CustomTemplateDef, more: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0), width: 600, height: 720, depth: 560 };
  const [id] = f.run('cabinet.create', at);
  const [template] = f.run('itemTemplate.create', { definition });
  f.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', handle: { template }, ...more });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const own = (xs: CabinetSolid[]) => xs.filter((s) => s.boardId.startsWith('handle:'));
  const size = (xs: CabinetSolid[]) =>
    (['x', 'y', 'z'] as const).map((k) => {
      const v = xs.flatMap((s) => s.faces.flat().map((p) => p[k]));
      return Math.round(Math.max(...v) - Math.min(...v));
    });
  return {
    f,
    id: id as string,
    c,
    closed: () => own(cabinetSolids(f.model, c())),
    open: () => own(openCabinetSolids(f.model, c())),
    size,
  };
}

describe(`${P} 5: úchytka z AI libovolného tvaru`, () => {
  it.each([
    ['rotace', KNOB, [32, 25, 32]],
    ['trubka', TUBE, [10, 40, 170]],
    ['odečtení', VOID, [60, 12, 120]],
  ] as const)(
    `${P} 5: %s – leží na líci čela ve správné velikosti a je ve výpisu i v pohledu`,
    (_n, def, want) => {
      const t = door(def);
      expect(t.size(t.closed())).toEqual(want);
      const front = Math.min(
        ...cabinetSolids(t.f.model, t.c())
          .filter((s) => !s.boardId.startsWith('handle:'))
          .flatMap((s) => s.faces.flat().map((p) => p.y)),
      );
      expect(Math.max(...t.closed().flatMap((s) => s.faces.flat().map((p) => p.y)))).toBeCloseTo(front, 3);
      expect(cabinetFittings(t.c(), t.f.model).find((r) => r.name === def.name)).toMatchObject({ count: 1 });
      const drawn = drawCabinetEditorView(t.f.model, t.id, 'front').primitives;
      t.f.run('cabinet.setSpace', { cabinetId: t.id, path: [], handle: null });
      const plain = drawCabinetEditorView(t.f.model, t.id, 'front').primitives;
      expect(t.closed()).toEqual([]);
      expect(drawn.length).toBeGreaterThan(plain.length);
    },
  );

  it(`${P} 5: na výklopu leží trubka vodorovně a otevře se s ním`, () => {
    const t = door(TUBE, { hinge: 'top' });
    expect(t.size(t.closed())).toEqual([170, 40, 10]);
    expect(t.size(t.open())).toEqual([170, 10, 40]);
  });
});
