// Vlastní šablona předmětu ve schránce mezi projekty (navrh-p2b-sablony 9, PS8): kus přinese typ, šablonu
// i profil, který šablona používá; shoda jména s jiným obsahem = „Název (2)“, stejný obsah = stávající.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';
import { tubeTable } from '../samples/item-template-shapes.ts';
import { errors, pack, project, type Project } from './testing.ts';

const P = 'navrh-p2b-sablony / PS8';

function withTable(p: Project, def = COFFEE_TABLE): Id {
  const [tid] = p.run('itemTemplate.create', { definition: def });
  const [st] = p.run('item.place', { template: tid, storeyId: p.storeyId, point: vec(0, 0) });
  return st as Id;
}

const templateOfItem = (p: Project, id: Id) => {
  const t = p.model.itemTypes[p.model.items[id]?.typeId as Id];
  const src = t?.source as { custom?: Id } | undefined;
  return p.model.itemTemplates[src?.custom as Id];
};

describe(`${P}: schránka přenese šablonu`, () => {
  it(`${P}: stolek zkopírovaný do jiného projektu přinese šablonu a jde měnit`, () => {
    const p = project(1);
    const st = withTable(p);
    const t = project(2);
    const [copy] = t.run('clipboard.paste', { package: pack(p, { ids: [st] }), storeyId: t.storeyId });
    expect(templateOfItem(t, copy as Id)?.name).toBe(COFFEE_TABLE.name);
    t.run('item.update', { itemId: copy, params: { šířka: 1500 } });
    const rows = t.query<{ items: { id: string; size: { width: number } }[] }>('item.list', {}).items;
    expect(rows.find((r) => r.id === copy)?.size.width).toBe(1500);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: šablona s profilem projektu přinese i profil`, () => {
    const p = project(1);
    const [tube] = p.run('profile.create', { template: 'tube-25' });
    const st = withTable(p, tubeTable(String(tube)));
    const t = project(2);
    const [copy] = t.run('clipboard.paste', { package: pack(p, { ids: [st] }), storeyId: t.storeyId });
    expect(templateOfItem(t, copy as Id)).toBeDefined();
    expect(Object.values(t.model.profiles).map((x) => x.name)).toContain(p.model.profiles[tube as Id]?.name);
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: shoda jména s jiným obsahem = „Název (2)“, stejný obsah = stávající šablona`, () => {
    const p = project(1);
    const st = withTable(p);
    const t = project(2);
    t.run('itemTemplate.create', { definition: { ...COFFEE_TABLE, markPrefix: 'KS' } });
    const pkg = pack(p, { ids: [st] });
    const [a] = t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId });
    expect(templateOfItem(t, a as Id)?.name).toBe(`${COFFEE_TABLE.name} (2)`);
    const [b] = t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId, point: vec(3000, 0) });
    expect(templateOfItem(t, b as Id)?.name).toBe(`${COFFEE_TABLE.name} (2)`);
    expect(Object.keys(t.model.itemTemplates)).toHaveLength(2);

    const same = project(3);
    same.run('itemTemplate.create', { definition: COFFEE_TABLE });
    const [c] = same.run('clipboard.paste', { package: pkg, storeyId: same.storeyId });
    expect(templateOfItem(same, c as Id)?.name).toBe(COFFEE_TABLE.name);
    expect(Object.keys(same.model.itemTemplates)).toHaveLength(1);
  });
});

describe(`${P}: profil šablony je vazba`, () => {
  it(`${P}: profil použitý vlastní šablonou nejde smazat`, () => {
    const p = project(1);
    const [tube] = p.run('profile.create', { template: 'tube-25' });
    p.run('itemTemplate.create', { definition: tubeTable(String(tube)) });
    expect(() => p.run('profile.delete', { profileId: tube })).toThrow(/Odkládací stolek trubkový/);
  });
});
