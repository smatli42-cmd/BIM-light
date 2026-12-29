// Skříň založená celá nad střechou (revize 2026-12-24, RD-8): nebyla by nikde vidět, příkaz ji odmítne.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { packSelection } from '../clipboard/pack.ts';
import { Editor } from '../commands/editor.ts';
import { cabinetSolids } from './solids.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';

const N = 'revize 2026-12-24 / RD-8';

/** Ukázka nabytek (podkroví) v editoru a místo skříně A12 pod šikminou. */
function loft() {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(findSample('nabytek')!, newId), {
    registry: createCoreRegistry(),
    newId,
  });
  const a12 = Object.values(ed.model.cabinets).find((c) => c.mark === 'A12')!;
  const at = { storeyId: a12.storeyId, point: a12.position, angle: a12.angle };
  return { ed, a12, at };
}
const BOX = { width: 600, height: 800, depth: 400 };
const message = (r: ReturnType<Editor['execute']>) => (r.ok ? 'prošlo' : r.error.message);

describe(N, () => {
  it(`${N}: skříň, deska i stůl celé nad střechou se odmítnou s hláškou a nic nevznikne`, () => {
    const { ed, at } = loft();
    const before = ed.model;
    const table = { width: 1200, height: 750, depth: 700 };
    const tries = [
      ed.execute('cabinet.create', { ...at, ...BOX, elevation: 9000 }),
      ed.execute('cabinet.createTop', { ...at, width: 1200, depth: 600, elevation: 9000 }),
      ed.execute('cabinet.createTable', { ...at, ...table, elevation: 9000 }),
    ];
    for (const r of tries) expect(message(r)).toContain('celá nad střechou');
    expect(ed.model).toBe(before);
  });

  it(`${N}: skříň z knihovny celá nad střechou se odmítne, na podlaze vznikne`, () => {
    const { ed, at } = loft();
    const high = ed.execute('cabinet.create', { ...at, ...BOX, elevation: 9000, point: { x: -50000, y: 0 } });
    if (!high.ok) throw new Error(high.error.message);
    ed.execute('cabinetType.save', { cabinetId: high.created[0], name: 'Vysoko' });
    const typeId = Object.values(ed.model.cabinetTypes).find((t) => t.name === 'Vysoko')!.id;
    expect(message(ed.execute('cabinetType.place', { typeId, ...at }))).toContain('celá nad střechou');
    expect(message(ed.execute('cabinetType.place', { typeId, ...at, point: { x: -50000, y: 0 } }))).toBe(
      'prošlo',
    );
  });

  it(`${N}: skříň jen seříznutá šikminou a skříň mimo střechu projdou`, () => {
    const { ed, at } = loft();
    expect(message(ed.execute('cabinet.create', { ...at, ...BOX, height: 2600 }))).toBe('prošlo');
    const far = { ...at, ...BOX, elevation: 9000, point: { x: -50000, y: 0 } };
    expect(message(ed.execute('cabinet.create', far))).toBe('prošlo');
  });

  it(`${N}: kopie skříně celé nad střechu se odmítne se stejnou hláškou (kopie, pole, vložení)`, () => {
    const { ed, a12 } = loft();
    const before = ed.model;
    const cabinetIds = [a12.id];
    const up = { x: 0, y: 0, z: 9000 };
    const paste = { package: packSelection(before, { cabinetIds }), storeyId: a12.storeyId, vector: up };
    const tries = [
      ed.execute('selection.copy', { cabinetIds, vector: up }),
      ed.execute('selection.copyArray', { cabinetIds, vector: up, count: 2 }),
      ed.execute('clipboard.paste', paste),
    ];
    for (const r of tries) expect(message(r)).toContain('celá nad střechou');
    expect(ed.model).toBe(before);
  });

  it(`${N}: z více vložených prvků se vynechá jen skříň nad střechou a hláška to řekne`, () => {
    const { ed, a12, at } = loft();
    const out = { x: -50000, y: 0 };
    const box = { ...at, ...BOX };
    const make = (point: typeof out, elevation: number) => {
      const r = ed.execute('cabinet.create', { ...box, point, elevation });
      if (!r.ok) throw new Error(r.error.message);
      return r.created[0]!;
    };
    const cabinetIds = [make(out, 9000), make({ x: out.x + 600, y: 0 }, 0)];
    const vector = { x: a12.position.x - out.x, y: a12.position.y - out.y, z: 0 };
    const paste = { package: packSelection(ed.model, { cabinetIds }), storeyId: a12.storeyId, vector };
    for (const [name, params] of [
      ['selection.copy', { cabinetIds, vector }],
      ['clipboard.paste', paste],
    ] as const) {
      const count = Object.keys(ed.model.cabinets).length;
      const r = ed.execute(name, params);
      if (!r.ok) throw new Error(r.error.message);
      expect(r.created).toHaveLength(1);
      expect(Object.keys(ed.model.cabinets)).toHaveLength(count + 1);
      expect(r.notes?.join()).toContain('celá nad střechou');
      expect(checkIntegrity(ed.model, { errorsOnly: true })).toEqual([]);
    }
  });
});

describe('připomínka 2026-12-11 / šikmina, kontrola editorů', () => {
  it('připomínka 2026-12-11 / šikmina: skříň mimo půdorys střechy zaklopení nemá, stejná jako bez střechy', () => {
    const { ed, at } = loft();
    const parts = (point: { x: number; y: number }) => {
      const r = ed.execute('cabinet.create', { ...at, ...BOX, point });
      if (!r.ok) throw new Error(r.error.message);
      const c = ed.model.cabinets[r.created[0]!]!;
      return cabinetSolids(ed.model, c).map((x) => x.boardId);
    };
    expect(parts({ x: -50000, y: 0 })).not.toContain('cover');
    expect(parts({ x: 50000, y: 50000 })).not.toContain('cover');
  });
});
