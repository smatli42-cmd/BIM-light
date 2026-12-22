// AI scénář – ruční editor šablon (docs/navrh-p2b-sablony.md PS6 a PS7): co jde v editoru myší, postaví AI stejnými
// jemnými příkazy – stolek 4.3 od prázdné šablony, umístění podle okolí, zkouška rozsahů s opravou a obrys desky
// nakreslený příkazy 2D kresby.
import { describe, expect, it } from 'vitest';
import type { CustomTemplate } from '../item-template/custom-types.ts';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-p2b-sablony';

function table() {
  const c = start();
  const run = (name: string, args: Record<string, unknown>) => {
    const r = c.ai.raw(name, args);
    if (!r.ok) throw new Error(`${name}: ${r.error?.message}`);
    return r;
  };
  const id = must(c.ai.call<string[]>('itemTemplate.new', { name: 'Stolek', width: 1200, depth: 600 })[0]);
  const t = () => must(c.ai.model().itemTemplates[id]) as CustomTemplate;
  const part = (kind: string, name: string) => {
    run('itemTemplate.addPart', { id, kind, name });
    return must(t().parts.at(-1)).id;
  };
  const set = (partId: string, field: string, formula: string) =>
    run('itemTemplate.setFormula', { id, path: `parts.${partId}.${field}`, formula });
  return { ...c, run, id, part, set, t };
}

/** Deska, čtyři nohy a volitelná police podle příkladu 4.3. */
function build(s: ReturnType<typeof table>) {
  const { run, id } = s;
  run('itemTemplate.setParam', { id, key: 'výška', default: 420, min: 300, max: 600 });
  run('itemTemplate.setParam', { id, key: 'deska', label: 'Tloušťka desky', unit: 'mm', default: 40 });
  run('itemTemplate.setParam', { id, key: 'noha', label: 'Noha', unit: 'mm', default: 50 });
  run('itemTemplate.setParam', { id, key: 'police', label: 'Police', unit: 'ano/ne', default: 1 });
  const top = s.part('roundedBox', 'Deska');
  for (const axis of ['x', 'y']) run('itemTemplate.placePart', { id, partId: top, axis, mode: 'fill' });
  s.set(top, 'dz', 'deska');
  s.set(top, 'z', 'výška - deska');
  const leg = s.part('box', 'Noha');
  for (const [k, v] of Object.entries({ dx: 'noha', dy: 'noha', x: '30', y: '0' })) s.set(leg, k, v);
  run('itemTemplate.placePart', { id, partId: leg, axis: 'z', mode: 'stretchTo', otherId: top });
  run('itemTemplate.setPart', {
    ...{ id, partId: leg, mirror: 'x' },
    repeat: { count: 2, dy: 'hloubka - noha' },
  });
  const shelf = s.part('box', 'Police');
  const at = { x: '30 + noha', dx: 'šířka - 2*(30 + noha)', y: 'noha', dy: 'hloubka - 2*noha' };
  for (const [k, v] of Object.entries({ ...at, z: '150', dz: 'deska/2', when: 'police' })) s.set(shelf, k, v);
  return { top, leg, shelf };
}

describe(`AI scénář: ${P} PS6, PS7 – editor šablon`, () => {
  it(`${P} PS6: stolek 4.3 jemnými příkazy, vložený kus má čtyři nohy a polici podle míry`, () => {
    const s = table();
    const { leg, shelf } = build(s);
    expect(s.t().parts.find((p) => p.id === leg)).toMatchObject({ z: '0', dz: 'výška - deska', mirror: 'x' });
    const ev = (params: Record<string, number>) =>
      s.ai
        .call<{ parts: { part: string }[] }>('itemTemplate.evaluate', {
          definition: definition(s.t()),
          params,
        })
        .parts.map((p) => p.part);
    expect(ev({}).filter((p) => p === leg)).toHaveLength(4);
    expect(ev({ police: 0 })).not.toContain(shelf);
    const point = { x: 0, y: 0 };
    s.run('item.place', { template: s.id, storeyId: s.storeyId, point });
    const items = s.ai.call<{ items: { size: object }[] }>('item.list', {}).items;
    expect(items[0]?.size).toMatchObject({ width: 1200, depth: 600, height: 420 });
  });

  it(`${P} PS6: překlep ve vzorci vrátí radu, kontrola a zkouška rozsahů najdou špatnou mez`, () => {
    const s = table();
    const { shelf } = build(s);
    const path = `parts.${shelf}.dx`;
    const bad = s.ai.raw('itemTemplate.setFormula', { id: s.id, path, formula: 'šířkaa - 100' });
    expect(bad.ok).toBe(false);
    expect(bad.error?.message).toMatch(/šířkaa.*šířka/);
    s.run('itemTemplate.setCheck', { id: s.id, formula: 'výška > 320', message: 'Stolek je moc nízký.' });
    const flex = () => JSON.stringify(s.ai.call('itemTemplate.flexMatrix', { id: s.id }));
    expect(flex()).toContain('Stolek je moc nízký');
    s.run('itemTemplate.setParam', { id: s.id, key: 'výška', min: 330 });
    expect(flex()).not.toContain('Stolek je moc nízký');
  });

  it(`${P} PS7: AI nakreslí obrys desky příkazy 2D kresby, deska se s šířkou natáhne`, () => {
    const s = table();
    const { top } = build(s);
    s.run('itemTemplate.setPart', { id: s.id, partId: top, kind: 'extrusion' });
    const blockId = must(s.ai.call<string[]>('itemTemplate.editOutline', { id: s.id, partId: top })[0]);
    const old = Object.values(s.ai.model().drafts).filter((d) => d.owner.kind === 'block');
    s.run('draft.delete', { draftIds: old.map((d) => d.id) });
    const xy = [
      [300, 0],
      [1200, 0],
      [1200, 600],
      [0, 600],
      [0, 200],
    ] as const;
    const path = { points: xy.map(([x, y]) => ({ x, y })), bulges: xy.map(() => 0), closed: true };
    s.run('draft.create', { blockId, shape: { kind: 'polyline', path } });
    s.run('itemTemplate.applyOutline', { id: s.id, partId: top, blockId });
    expect(s.ai.model().blocks[blockId]).toBeUndefined();
    expect(s.t().parts.find((p) => p.id === top)?.shape).toMatchObject({ kind: 'extrusion' });
    const wide = s.ai.call<{ envelope: { w: number }; issues: unknown[] }>('itemTemplate.evaluate', {
      definition: definition(s.t()),
      params: { šířka: 1500 },
    });
    expect(wide).toMatchObject({ envelope: { w: 1500 }, issues: [] });
  });
});

/** Šablona projektu bez id = definice pro dotazy. */
function definition({ id: _, ...d }: CustomTemplate) {
  return d;
}
