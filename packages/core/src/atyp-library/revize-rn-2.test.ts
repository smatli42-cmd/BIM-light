// Otisk kopie se spotřebičem a okno „Co se změní“ (revize 2026-12-24 RN-35 až RN-38).
import { describe, expect, it } from 'vitest';
import { isEdited } from './link-state.ts';
import { box, lib, project, save, type Id, type Project } from './revize-testing.ts';

const line = (p: Project, w = [600, 600, 800]) => {
  let x = 0;
  const ids = w.map((width) => {
    const id = box(p, x, { width });
    x += width;
    return id;
  });
  const [aid] = p.run('assembly.create', { memberIds: ids, name: 'Linka' });
  return { ids, aid: aid as Id };
};
describe('revize 2026-12-24 – Moje atypy 2', () => {
  it('STAV-nabytek A5b: kopie skříně i s troubou není „upraveno v projektu“', async () => {
    const a = project(0);
    const id0 = box(a, 0);
    a.run('cabinet.splitSpace', { cabinetId: id0, path: [], dir: 'rows' });
    a.run('cabinet.setSpaceSize', { cabinetId: id0, path: [0], size: 590 });
    a.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: id0, path: [0] } });
    const e = await save(a, lib(), id0, 'S');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    expect(isEdited(b.model, id!)).toBe(false);
    const made = b.run('selection.copy', {
      cabinetIds: [id],
      itemIds: Object.keys(b.model.items),
      vector: { x: 2000, y: 0 },
    });
    const copy = made.find((x) => b.model.cabinets[x])!;
    expect(Object.values(b.model.items)).toHaveLength(2);
    expect(isEdited(b.model, copy)).toBe(false);
  });
  it('STAV-nabytek A5b: Co se změní: stejná verze neupravené sestavy se stejně pojmenovanými skříněmi = nic', async () => {
    const a = project(0);
    const k = line(a);
    const e = await save(a, lib(), k.aid, 'L');
    const r = a.query<{ changes: unknown[] }>('atypLibrary.diff', { id: k.aid, entry: e });
    expect(r.changes).toEqual([]);
  });
  it('STAV-nabytek A5b: Co se změní: ubylý kus stejného názvu se ohlásí', async () => {
    const a = project(0);
    const k = line(a, [600, 600, 600]);
    const e = await save(a, lib(), k.aid, 'L');
    const x = box(a, 1800);
    a.run('assembly.addMember', { assemblyId: k.aid, memberIds: [x] });
    const r = a.query<{ changes: { kind: string }[] }>('atypLibrary.diff', { id: k.aid, entry: e });
    expect(r.changes.map((c) => c.kind)).toContain('remove');
  });
  it('STAV-nabytek A5b: změna tloušťky pracovní desky sestavy = „upraveno v projektu“', async () => {
    const a = project(0);
    const k = line(a);
    const [top] = a.run('worktop.create', { cabinetIds: k.ids });
    await save(a, lib(), k.aid, 'L');
    expect(isEdited(a.model, k.aid)).toBe(false);
    a.run('worktop.update', { worktopId: top, thickness: 20 });
    expect(isEdited(a.model, k.aid)).toBe(true);
  });
});
