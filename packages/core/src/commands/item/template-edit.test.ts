import { describe, expect, it } from 'vitest';
import { project } from '../../clipboard/testing.ts';
import { SHELF_TABLE } from '../../samples/shelf-table-def.ts';
import type { CustomTemplate } from '../../item-template/custom-types.ts';

const P = 'navrh-p2b-sablony PS6';

function start() {
  const p = project(1);
  const e = p.editor;
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r;
  };
  /** Hláška odmítnutého příkazu; model se nesmí změnit. */
  const fails = (name: string, params: unknown) => {
    const before = e.model;
    const r = e.execute(name, params);
    expect(e.model).toBe(before);
    return r.ok ? '' : r.error.message;
  };
  const id = run('itemTemplate.create', { definition: SHELF_TABLE }).created[0] ?? '';
  const t = (x = id) => e.model.itemTemplates[x] as CustomTemplate;
  return { e, run, fails, id, t, storeyId: p.storeyId };
}

describe(`${P}: jemné příkazy šablony`, () => {
  it(`${P}: výchozí míra je jeden krok Zpět`, () => {
    const s = start();
    s.run('itemTemplate.setParam', { id: s.id, key: 'šířka', default: 1400 });
    expect(s.t().params[0]).toMatchObject({ default: 1400, min: 600, max: 2000 });
    s.e.undo();
    expect(s.t().params[0]?.default).toBe(1200);
  });

  it(`${P}: přejmenovaná míra projde vzorce a kus si nechá svou hodnotu`, () => {
    const s = start();
    s.run('item.place', {
      template: s.id,
      storeyId: s.storeyId,
      point: { x: 0, y: 0 },
      params: { šířka: 900 },
    });
    s.run('itemTemplate.setParam', { id: s.id, key: 'šířka', newKey: 'délka' });
    expect(s.t().parts[2]?.dx).toBe('délka - 2*(30 + noha)');
    const item = Object.values(s.e.model.items)[0];
    const type = item && s.e.model.itemTypes[item.typeId];
    expect({ ...type?.params, ...item?.params }).toMatchObject({ délka: 900 });
    expect({ ...type?.params, ...item?.params }).not.toHaveProperty('šířka');
    expect(s.fails('itemTemplate.setParam', { id: s.id, key: 'délka', newKey: 'hloubka' })).toMatch(
      /už má jiná/,
    );
  });

  it(`${P}: zrušení meze a kroku hodnotou null, ano/ne ztratí meze`, () => {
    const s = start();
    s.run('itemTemplate.setParam', { id: s.id, key: 'šířka', step: null, max: null });
    expect(s.t().params[0]).toEqual({ key: 'šířka', label: 'Šířka', unit: 'mm', default: 1200, min: 600 });
    s.run('itemTemplate.setParam', { id: s.id, key: 'zásuvka', unit: 'ano/ne', default: 0 });
    expect(s.t().params.at(-1)).toEqual({ key: 'zásuvka', label: 'Zásuvka', unit: 'ano/ne', default: 0 });
  });

  it(`${P}: použitou míru nejde odebrat a hláška řekne kde`, () => {
    const s = start();
    expect(s.fails('itemTemplate.removeParam', { id: s.id, key: 'noha' })).toMatch(/používá: Noha, Police/);
    s.run('itemTemplate.setParam', { id: s.id, key: 'navíc' });
    s.run('itemTemplate.removeParam', { id: s.id, key: 'navíc' });
    expect(s.t().params).toHaveLength(6);
  });

  it(`${P} / maketa A6: chybný vzorec nic nezmění a vrátí návrh`, () => {
    const s = start();
    const m = s.fails('itemTemplate.setFormula', { id: s.id, path: 'parts.p.dx', formula: 'šířkaa - 10' });
    expect(m).toContain('Neznámá míra „šířkaa“. Myslel jste „šířka“?');
  });

  it(`${P}: chyba ve vzorci skrytého dílu se taky odmítne`, () => {
    const s = start();
    s.run('itemTemplate.setParam', { id: s.id, key: 'police', default: 0 });
    expect(s.fails('itemTemplate.setFormula', { id: s.id, path: 'parts.p.dx', formula: 'nic' })).toMatch(
      /nic/,
    );
  });

  it(`${P}: nová míra z hodnoty dosadí jméno do vzorce`, () => {
    const s = start();
    s.run('itemTemplate.measureFrom', {
      id: s.id,
      path: 'parts.n.x',
      key: 'odsazení',
      label: 'Odsazení nohou',
    });
    expect(s.t().parts[1]?.x).toBe('odsazení');
    expect(s.t().params.at(-1)).toEqual({
      key: 'odsazení',
      label: 'Odsazení nohou',
      unit: 'mm',
      default: 30,
    });
  });

  it(`${P}: umístění dílu zapíše vzorce`, () => {
    const s = start();
    s.run('itemTemplate.setFormula', { id: s.id, path: 'parts.n.dz', formula: 200 });
    s.run('itemTemplate.placePart', { id: s.id, partId: 'n', axis: 'z', mode: 'stretchTo', otherId: 'd' });
    expect(s.t().parts[1]).toMatchObject({ z: '0', dz: 'výška - deska' });
    expect(
      s.fails('itemTemplate.placePart', { id: s.id, partId: 'n', axis: 'z', mode: 'stretchTo' }),
    ).toMatch(/nejde/);
  });

  it(`${P} / maketa A5: prázdná šablona se skládá po dílech, vložit jde až s dílem`, () => {
    const s = start();
    const id = s.run('itemTemplate.new', {}).created[0] ?? '';
    expect(s.t(id)).toMatchObject({ name: 'Nová šablona', markPrefix: 'P', parts: [] });
    expect(s.fails('item.place', { template: id, storeyId: s.storeyId, point: { x: 0, y: 0 } })).not.toBe('');
    s.run('itemTemplate.setParam', { id, key: 'šířka', default: 800 });
    const r = s.run('itemTemplate.addPart', { id, kind: 'box' });
    expect(r.output).toEqual({ partId: 'p1' });
    expect(s.t(id).parts[0]).toMatchObject({ name: 'Kvádr', x: '(šířka - 400) / 2', role: 'body' });
    s.run('item.place', { template: id, storeyId: s.storeyId, point: { x: 0, y: 0 } });
    expect(s.fails('itemTemplate.removePart', { id, partId: 'p1' })).toMatch(/aspoň jeden viditelný díl/);
  });

  it(`${P}: tvar, opakování a zrcadlení dílu, kopie a smazání`, () => {
    const s = start();
    s.run('itemTemplate.setPart', { id: s.id, partId: 'n', kind: 'cylinder', mirror: null, repeat: null });
    expect(s.t().parts[1]).toMatchObject({ shape: { kind: 'cylinder', axis: 'z' }, dx: 'noha' });
    expect(s.t().parts[1]).not.toHaveProperty('mirror');
    expect(s.t().parts[1]).not.toHaveProperty('repeat');
    s.run('itemTemplate.duplicatePart', { id: s.id, partId: 'n' });
    expect(s.t().parts.map((p) => p.name)).toEqual(['Deska', 'Noha', 'Noha 2', 'Police']);
    s.run('itemTemplate.removePart', { id: s.id, partId: 'p1' });
    expect(s.t().parts).toHaveLength(3);
  });

  it(`${P}: z výřezu v šabloně bez skupin materiálu jde udělat kvádr`, () => {
    const s = start();
    const id = s.run('itemTemplate.new', {}).created[0] ?? '';
    s.run('itemTemplate.addPart', { id, kind: 'cut' });
    const partId = s.t(id).parts[0]?.id;
    s.run('itemTemplate.setPart', { id, partId, kind: 'box' });
    expect(s.t(id).parts[0]).toMatchObject({ role: 'body', shape: { kind: 'box' } });
    expect(s.t(id).roles).toEqual([{ key: 'body', label: 'Díly' }]);
  });
  it(`${P}: vztahy, kontroly a skupiny materiálu`, () => {
    const s = start();
    s.run('itemTemplate.setRelation', { id: s.id, key: 'z_police', newKey: 'police_od_země', formula: 160 });
    expect(s.t().parts[2]?.z).toBe('police_od_země');
    expect(s.fails('itemTemplate.removeRelation', { id: s.id, key: 'police_od_země' })).toMatch(/používá/);
    s.run('itemTemplate.setCheck', { id: s.id, formula: 'noha < 200', message: 'Noha je moc silná.' });
    expect(s.fails('itemTemplate.setCheck', { id: s.id, formula: 'noha > 200', message: 'X' })).toMatch(
      /Neplatí kontrola: X/,
    );
    s.run('itemTemplate.removeCheck', { id: s.id, index: 1 });
    expect(s.t().checks).toHaveLength(1);
    const r = s.run('itemTemplate.setRole', { id: s.id, label: 'Skleněná police' });
    expect(r.output).toEqual({ role: 'sklenena-police' });
    s.run('itemTemplate.setPart', { id: s.id, partId: 'p', role: 'sklenena-police' });
    expect(s.fails('itemTemplate.removeRole', { id: s.id, key: 'sklenena-police' })).toMatch(/Police/);
  });

  it(`${P}: AI vidí tabulku zkoušky a volby umístění dotazem`, () => {
    const s = start();
    const f = s.e.query('itemTemplate.flexMatrix', { id: s.id });
    expect(f.ok && f.data).toMatchObject({
      tried: 14,
      findings: [{ gap: { parts: ['p', 'd'] }, fix: { value: 310 } }],
    });
    const p = s.e.query('itemTemplate.placements', { id: s.id, partId: 'p', axis: 'x' });
    expect(p.ok && (p.data as { label: string }[]).map((x) => x.label)).toContain('Na střed šířky');
  });
});
