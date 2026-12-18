// Vazby na prvky mimo výběr při kopii mezi projekty (docs/STAV-kopie-mezi-projekty.md, Rozhodl Code; stejná
// pravidla jako vložení na jiné podlaží, revize 50-1): vršek k desce mimo výběr = pevná výška, kóta bez svých
// prvků se vynechá, celá skupina přejde jako skupina.
import { builtinOf } from '../item/template-for.ts';
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import { errors, pack, project, roomWalls } from './testing.ts';

describe('kopie mezi projekty – vazby mimo výběr', () => {
  it('kopie mezi projekty 3: vršek stěny k desce, která se nekopíruje, je v cíli pevná výška', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const typeId = Object.values(p.model.slabTypes)[0]?.id;
    const [slab] = p.run('slab.create', {
      storeyId: p.storeyId,
      typeId,
      rect: { a: vec(-500, -500), b: vec(4500, 3500) },
      topOffset: 2900,
    });
    p.run('wall.attachTop', { wallIds: walls, slabId: slab });
    const src = p.model.elements[walls[0] as Id];
    if (src?.category !== 'wall') throw new Error('stěna');
    const h = resolveHeight(p.model, src.height);
    const pkg = pack(p, { wallIds: walls });
    expect(Object.keys(pkg.model.elements)).not.toContain(slab);
    const t = project(2);
    const [copy] = t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId });
    const w = t.model.elements[copy as Id];
    if (w?.category !== 'wall') throw new Error('kopie stěny');
    expect(w.height.top).toEqual({ kind: 'height', value: h.top - h.bottom });
    expect(errors(t.model)).toEqual([]);
  });

  it('kopie mezi projekty 3: kóta bez svých prvků se vynechá, kóta se stěnami jde s nimi', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const view = Object.keys(p.model.views)[0];
    const [own] = p.run('dimension.create', {
      kind: 'length',
      ref: { wallId: walls[0], face: 'ref' },
      viewId: view,
    });
    const [other] = p.run('dimension.create', {
      kind: 'length',
      ref: { wallId: walls[1], face: 'ref' },
      viewId: view,
    });
    const pkg = pack(p, { wallIds: [walls[0], walls[2]], dimensionIds: [own, other] });
    expect(pkg.selection.dimensionIds).toEqual([own]);
    const t = project(2);
    t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId });
    expect(Object.values(t.model.dimensions)).toHaveLength(1);
    expect(errors(t.model)).toEqual([]);
  });

  it('kopie mezi projekty 3: celá skupina přejde jako skupina s typem', () => {
    const p = project(1);
    const walls = roomWalls(p);
    const [group] = p.run('group.create', { memberIds: walls, name: 'Koupelna' });
    const t = project(2);
    t.run('clipboard.paste', { package: pack(p, { wallIds: walls }), storeyId: t.storeyId });
    const groups = Object.values(t.model.groups);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.memberIds).toHaveLength(4);
    expect(groups[0]?.id).not.toBe(group);
    expect(t.model.groupTypes[groups[0]?.typeId ?? '']?.name).toBe(
      p.model.groupTypes[p.model.groups[group as Id]?.typeId ?? '']?.name,
    );
    expect(errors(t.model)).toEqual([]);
  });

  it('STAV-nabytek-spotrebice S2 (kontrola kroku): spotřebič bez své skříně se vloží volně, bez vazby host', () => {
    const p = project(1);
    const [c] = p.run('cabinet.create', {
      storeyId: p.storeyId,
      point: vec(0, 0),
      width: 600,
      height: 870,
      depth: 600,
    });
    const [oven] = p.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: c, path: [] } });
    const t = project(2);
    const [copy] = t.run('clipboard.paste', { package: pack(p, { ids: [oven] }), storeyId: t.storeyId });
    const it = Object.values(t.model.items)[0];
    expect(copy).toBeDefined();
    expect(builtinOf(t.model.itemTypes[it?.typeId as Id]?.source)).toBe('oven');
    expect(it?.mount).toBeUndefined();
    expect(errors(t.model)).toEqual([]);
  });
});
