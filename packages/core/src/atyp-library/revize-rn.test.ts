// Sestava a skříň z knihovny: výřez desky, výška, otisk, kóty, popisky (revize 2026-12-24 RN-30 až RN-37).
import { describe, expect, it } from 'vitest';
import { isEdited } from './link-state.ts';
import { manageAtypLibrary } from './manage.ts';
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import { box, errors, lib, project, save, type Id, type Project } from './revize-testing.ts';

function kitchen(p: Project) {
  const ids = [box(p, 0), box(p, 600), box(p, 1200)];
  p.run('cabinet.splitSpace', { cabinetId: ids[0], path: [], dir: 'rows' });
  p.run('cabinet.setSpaceSize', { cabinetId: ids[0], path: [0], size: 590 });
  p.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: ids[0], path: [0] } });
  const [top] = p.run('worktop.create', { cabinetIds: ids });
  const [aid] = p.run('assembly.create', { memberIds: ids, name: 'Kuchyň' });
  p.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  return { ids, top: top as Id, aid: aid as Id };
}
/** Výřez desky v soustavě první skříňky. */
const rel = (p: Project, topId: Id) => {
  const w = p.model.worktops[topId]!;
  const f = cabinetFrame(p.model, p.model.cabinets[w.cabinetIds[0]!]!);
  return (w.cutouts ?? []).map((c) => {
    const q = toLocal(f, c);
    return [Math.round(q.x), Math.round(q.y)];
  });
};

describe('revize 2026-12-24 – Moje atypy', () => {
  it('STAV-nabytek A5b: natočená sestava z knihovny nese ruční výřez desky na stejném místě', async () => {
    const a = project(0);
    const k = kitchen(a);
    a.run('cutout.add', { worktopId: k.top, shape: 'circle', x: 900, y: 300, width: 35 });
    const e = await save(a, lib(), k.aid, 'K');
    const b = project(1);
    b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 5000, y: 3000 }, rotation: 90 });
    expect(rel(b, Object.keys(b.model.worktops)[0]!)).toEqual(rel(a, k.top));
  });
  it('STAV-nabytek A5b: nenatočená sestava z knihovny nese ruční výřez desky na stejném místě', async () => {
    const a = project(0);
    const k = kitchen(a);
    a.run('cutout.add', { worktopId: k.top, shape: 'circle', x: 900, y: 300, width: 35 });
    const e = await save(a, lib(), k.aid, 'K');
    const b = project(1);
    b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 5000, y: 3000 } });
    expect(rel(b, Object.keys(b.model.worktops)[0]!)).toEqual(rel(a, k.top));
  });
  it('STAV-nabytek A5b: aktualizace sestavy ponechá výšku nad podlahou', async () => {
    const a = project(0);
    const k = kitchen(a);
    const e = await save(a, lib(), k.aid, 'K');
    const b = project(1);
    const [aid] = b.run('atypLibrary.place', {
      entry: e,
      storeyId: b.storeyId,
      point: { x: 0, y: 0 },
      elevation: 300,
    });
    const z = () => b.model.furnitureAssemblies[aid!]!.memberIds.map((i) => b.model.cabinets[i]!.elevation);
    const was = z();
    b.run('atypLibrary.update', { id: aid, entry: e });
    expect(z()).toEqual(was);
  });
  it('STAV-nabytek A5b: skříň ze sestavy se společným soklem: právě vložená kopie není „upraveno v projektu“', async () => {
    const a = project(0);
    const k = kitchen(a);
    const e = await save(a, lib(), k.ids[1]!, 'S');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    expect(isEdited(b.model, id!)).toBe(false);
  });
  it('STAV-nabytek A5b: kopie sestavy s troubou není „upraveno v projektu“', async () => {
    const a = project(0);
    const k = kitchen(a);
    const e = await save(a, lib(), k.aid, 'S');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    expect(isEdited(b.model, id!)).toBe(false);
    const made = b.run('selection.copy', {
      cabinetIds: Object.keys(b.model.cabinets),
      itemIds: Object.keys(b.model.items),
      worktopIds: Object.keys(b.model.worktops),
      vector: { x: 5000, y: 0 },
    });
    const copy =
      made.find((x) => b.model.furnitureAssemblies[x]) ??
      Object.keys(b.model.furnitureAssemblies).find((x) => x !== id)!;
    expect(b.model.furnitureAssemblies[copy]!.library?.hash).toBeTruthy();
    expect(isEdited(b.model, copy)).toBe(false);
  });
  it('STAV-nabytek A5b: posun a otočení sestavy není „upraveno v projektu“', async () => {
    const a = project(0);
    const k = kitchen(a);
    const e = await save(a, lib(), k.aid, 'S');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    b.run('selection.transform', {
      cabinetIds: b.model.furnitureAssemblies[id!]!.memberIds,
      rotate: { center: { x: 100, y: 77 }, angleDeg: 33 },
    });
    expect(isEdited(b.model, id!)).toBe(false);
  });
  it('STAV-nabytek A5b: aktualizace atypu ponechá vlastní kóty, skryté kóty a přepis grafiky (nejsou obsah)', async () => {
    const a = project(0);
    const c = box(a, 0);
    const e = await save(a, lib(), c, 'S');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    b.run('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [
        { x: 0, y: 0 },
        { x: 600, y: 0 },
      ],
      offset: -300,
    });
    expect(b.model.cabinets[id!]!.dims).toHaveLength(1);
    expect(isEdited(b.model, id!)).toBe(false);
    b.run('atypLibrary.update', { id, entry: e });
    expect(b.model.cabinets[id!]!.dims).toHaveLength(1);
  });
  it('STAV-nabytek A5b: uložení sestavy se stejným názvem jako skříň nepřepíše skříň v knihovně', async () => {
    const a = project(0);
    const k = kitchen(a);
    const store = lib();
    await save(a, store, k.ids[1]!, 'Kuchyň');
    await save(a, store, k.aid, 'Kuchyň');
    expect((await store.list()).map((s) => ('kind' in s ? s.kind : '')).sort()).toEqual([
      'assembly',
      'cabinet',
    ]);
  });
  it('STAV-nabytek A5b: aktualizace sestavy ve skupině: skupina dál drží sestavu', async () => {
    const a = project(0);
    const ids = [box(a, 0), box(a, 600)];
    const [aid] = a.run('assembly.create', { memberIds: ids, name: 'Linka' });
    const e = await save(a, lib(), aid!, 'L');
    const [w] = a.run('wall.chain', {
      storeyId: a.storeyId,
      typeId: a.byName('wallTypes', 'Zdivo 300'),
      points: [
        { x: 0, y: 3000 },
        { x: 3000, y: 3000 },
      ],
    });
    a.run('group.create', { memberIds: [w, ...ids] });
    const n = () => Object.values(a.model.groups)[0]?.memberIds?.length;
    const was = n();
    a.run('atypLibrary.update', { id: aid, entry: e });
    expect(errors(a.model)).toEqual([]);
    expect(n()).toBe(was);
  });
  it('STAV-nabytek A5b: popiska kusu sestavy po aktualizaci drží', async () => {
    const a = project(0);
    const ids = [box(a, 0), box(a, 600)];
    const [aid] = a.run('assembly.create', { memberIds: ids, name: 'Linka' });
    const e = await save(a, lib(), aid!, 'L');
    a.run('label.add', { elementIds: ids });
    a.run('atypLibrary.update', { id: aid, entry: e });
    const links = Object.values(a.model.drafts).flatMap((d) =>
      d.shape.kind === 'label' && d.shape.link ? [d.shape.link.elementId] : [],
    );
    expect(links.filter((x) => !a.model.cabinets[x])).toEqual([]);
  });
  it('STAV-nabytek A5b: přejmenování kategorie na už existující ji nezdvojí', () => {
    const rename = () =>
      manageAtypLibrary(
        { entries: [], categories: ['A', 'B'] },
        { op: 'renameCategory', from: 'A', name: 'B' },
        { newId: () => 'x', now: '' },
      );
    expect(rename).toThrow('už je');
  });
});
