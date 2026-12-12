// Běžná kóta k nábytku v půdorysu (pokyn uživatele 2026-12-12: „kotovani nabytku nefunguje v pudorysu …
// mohlo se povolit kotovat nabytek normalnimi kotami“): kóta se přichytí k hranám, rohům a osám dílců,
// řetěz po osách boků a příček bez tloušťky lamina, kóta jde se skříní, se smazaným dílcem zmizí.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { measureDimension } from '../dimension/measure.ts';
import { pickOutlineRef } from '../dimension/outline-pick.ts';
import { fixture } from '../testing/fixture.ts';
import { boardBox } from './frame.ts';

const P = 'pokyn uživatele 2026-12-12 / kóty nábytku běžnou kótou';

/** Skříň 1200 × 2000 × 600 o třech sloupcích: boky a dvě příčky. */
function scene() {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1200,
    height: 2000,
    depth: 600,
  });
  const id = cid as string;
  f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  f.run('cabinet.splitSpace', { cabinetId: id, path: [1], dir: 'cols' });
  return { f, id };
}

/** Svislé dílce po šířce (boky a příčky) zleva doprava. */
const uprights = (f: ReturnType<typeof fixture>, id: string) =>
  f.model.cabinets[id]!.boards.filter((b) => b.orientation === 'side').sort((a, b) => a.x - b.x);

const dims = (f: ReturnType<typeof fixture>) => Object.values(f.model.dimensions);

describe(P, () => {
  it(`${P}: nástroj Kóta v půdorysu najde osu příčky, hranu a roh dílce`, () => {
    const { f, id } = scene();
    const view = f.model.views[f.viewId]!;
    const mid = uprights(f, id)[1]!;
    const k = boardBox(mid);
    const axis = pickOutlineRef(f.model, view, vec(k.x + k.dx / 2, 100), 1);
    expect(axis?.ref).toMatchObject({ outline: 'cabinet', ownerId: id, boardId: mid.id, edge: 5 });
    const face = pickOutlineRef(f.model, view, vec(k.x + k.dx, 100), 1);
    expect(face?.ref).toMatchObject({ outline: 'cabinet', boardId: mid.id });
    const corner = pickOutlineRef(f.model, view, vec(k.x, k.y), 1);
    expect(corner?.ref.vertex).toBeDefined();
  });

  it(`${P}: řetězová kóta po osách čtyř svislých dílců – bez tloušťky lamina, jde se skříní`, () => {
    const { f, id } = scene();
    const ups = uprights(f, id);
    expect(ups).toHaveLength(4);
    const axis = (i: number) => ({ outline: 'cabinet', ownerId: id, boardId: ups[i]!.id, edge: 5 });
    for (let i = 0; i < 3; i++)
      f.run('dimension.create', {
        viewId: f.viewId,
        kind: 'linear',
        refs: [axis(i), axis(i + 1)],
        offset: -300,
      });
    const centers = ups.map((b) => boardBox(b).x + boardBox(b).dx / 2);
    const expected = [0, 1, 2].map((i) => Math.round(centers[i + 1]! - centers[i]!));
    expect(dims(f).map((d) => Math.round(measureDimension(f.model, d)))).toEqual(expected);
    // Skříň posunutá o 500 mm – kóty počítané z modelu se nemění, odkazy zůstávají platné.
    f.run('cabinet.update', { cabinetId: id, position: vec(500, 0) });
    expect(dims(f).map((d) => Math.round(measureDimension(f.model, d)))).toEqual(expected);
    expect(checkIntegrity(f.model)).toEqual([]);
    // Číslo kóty mezi dílci téže skříně: srozumitelná hláška (kontrola rozdílu), ne „rozměr desky“.
    const first = dims(f)[0]!;
    expect(() => f.run('dimension.setValue', { dimensionId: first.id, value: 500 })).toThrow(
      /editoru skříně/,
    );
  });

  it(`${P}: kóta k dílci zmizí se smazanou skříní (celistvost bez chyb)`, () => {
    const { f, id } = scene();
    const ups = uprights(f, id);
    f.run('dimension.create', {
      viewId: f.viewId,
      kind: 'linear',
      refs: [
        { outline: 'cabinet', ownerId: id, boardId: ups[0]!.id, edge: 3 },
        { outline: 'cabinet', ownerId: id, boardId: ups[3]!.id, edge: 1 },
      ],
      offset: -300,
    });
    expect(Math.round(measureDimension(f.model, dims(f)[0]!))).toBe(1200);
    f.run('selection.delete', { cabinetIds: [id] });
    expect(dims(f)).toEqual([]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
