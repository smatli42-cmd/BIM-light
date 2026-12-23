// Vlastní šablona předmětu: odečítaný díl, rozsahy, poškozený soubor, volby, role (revize 2026-12-24 RN-16 až RN-25).
import { beforeAll, describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import type { CustomTemplateDef } from './custom-types.ts';
import { fixture } from '../testing/fixture.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import { COFFEE_TABLE } from './example.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const err = (f: Any, n: string, p: unknown): string => {
  const r = f.editor.execute(n, p);
  return r.ok ? '' : r.error.message;
};
const D: CustomTemplateDef = {
  name: 'T',
  markPrefix: 'V',
  function: 'furniture',
  mounts: ['free'],
  params: [
    { key: 'd', label: 'D', unit: 'mm', default: 300, min: 50, max: 2000, step: 100 },
    { key: 'e', label: 'E', unit: 'mm', default: 300, min: 50, max: 2000 },
  ],
  roles: [{ key: 'r', label: 'R' }],
  parts: [
    {
      id: 'v',
      name: 'A',
      role: 'r',
      shape: { kind: 'box' },
      x: '0',
      y: '0',
      z: '0',
      dx: 'd',
      dy: 'e',
      dz: '300',
    },
    {
      id: 'k',
      name: 'K',
      role: 'r',
      shape: { kind: 'box' },
      x: '0',
      y: '0',
      z: '300',
      dx: 'd',
      dy: 'e',
      dz: '20',
    },
    {
      id: 'o',
      name: 'O',
      role: 'odečíst',
      from: ['k'],
      shape: { kind: 'box' },
      x: '50',
      y: '50',
      z: '100',
      dx: '50',
      dy: '50',
      dz: '300',
    },
  ],
};
beforeAll(loadTestKernel);

describe('navrh-p2b-sablony: rozsahy, soubor a odečítání', () => {
  it('navrh-p2b-sablony: smazání jediného dílu z from nezačne řezat jiné díly', () => {
    const f = fixture();
    const [t] = f.run('itemTemplate.create', { definition: D });
    const v = () =>
      ((f.editor.query('itemTemplate.evaluate', { id: t }) as Any).data.parts as Any[]).find(
        (p) => p.part === 'v',
      );
    expect(v().triangles).toBeUndefined();
    f.editor.execute('itemTemplate.removePart', { id: t, partId: 'k' });
    expect(v().triangles).toBeUndefined();
  });
  it('navrh-p2b-sablony: zmenšený rozsah a krok: jiná míra kusu jde dál měnit', () => {
    const f = fixture();
    const [t] = f.run('itemTemplate.create', { definition: D });
    const [i] = f.run('item.place', {
      template: t,
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      params: { d: 1500 },
    });
    f.run('itemTemplate.setParam', { id: t, key: 'd', max: 950 });
    expect(err(f, 'item.update', { itemId: i, params: { e: 400 } })).toBe('');
  });
  it('navrh-p2b-sablony: výchozí mimo krok: šablona jde vložit', () => {
    const f = fixture();
    const [t] = f.run('itemTemplate.create', {
      definition: { ...D, params: [{ ...D.params[0]!, default: 950, max: 950 }, D.params[1]!] },
    });
    expect(err(f, 'item.place', { template: t, storeyId: f.storeyId, point: { x: 0, y: 0 } })).toBe('');
  });
  it('navrh-p2b-sablony: poškozený soubor šablony: česká hláška, ne TypeError', () => {
    for (const bad of [
      { params: {} },
      { roles: {} },
      { derived: 5 },
      { checks: {} },
      { mounts: 5 },
      { params: [null] },
      { roles: [null] },
    ]) {
      const p = project(1);
      const [tid] = p.run('itemTemplate.create', { definition: COFFEE_TABLE });
      const ex: Any = p.query('itemTemplate.export', { templateId: tid });
      let m: string;
      try {
        m = err(project(2), 'itemTemplate.import', {
          file: { ...ex.file, template: { ...ex.file.template, ...bad } },
        });
      } catch (e) {
        m = 'VÝJIMKA ' + (e as Error).message;
      }
      expect.soft(m).not.toMatch(/VÝJIMKA|is not|Cannot|undefined/);
    }
  });
  it('navrh-p2b-sablony: krok 0,1', () => {
    const f = fixture();
    const [t] = f.run('itemTemplate.create', {
      definition: { ...D, params: [{ ...D.params[0]!, step: 0.1 }, D.params[1]!] },
    });
    const [i] = f.run('item.place', {
      template: t,
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      params: { d: 100.3 },
    });
    expect(f.model.items[i!]!.params.d).toBe(100.3);
  });
});

describe('navrh-p2b-sablony 4.4: volby a skupiny materiálu', () => {
  const notes = (f: Any, n: string, p: unknown): string => {
    const r = f.editor.execute(n, p);
    return r.ok ? (r.notes ?? []).join(' | ') : 'CHYBA ' + r.error.message;
  };
  const D2: CustomTemplateDef = {
    name: 'T',
    markPrefix: 'V',
    function: 'furniture',
    mounts: ['free'],
    params: [
      { key: 'd', label: 'D', unit: 'mm', default: 300, min: 1, max: 2000 },
      { key: 'tvar', label: 'Tvar', unit: 'mm', default: 'a', options: ['a', 'b'] },
    ],
    roles: [
      { key: 'r', label: 'R' },
      { key: 'q', label: 'Q' },
    ],
    parts: [
      {
        id: 'v',
        name: 'A',
        role: 'r',
        shape: { kind: 'box' },
        x: '0',
        y: '0',
        z: '0',
        dx: 'd',
        dy: '200',
        dz: '300',
      },
      {
        id: 'k',
        name: 'K',
        role: 'q',
        shape: { kind: 'box' },
        x: '0',
        y: '0',
        z: '300',
        dx: 'd',
        dy: '200',
        dz: '20',
      },
    ],
  };
  const start = () => {
    const f = fixture();
    const [t] = f.run('itemTemplate.create', { definition: D2 });
    return { f, t: t! };
  };
  const at = (f: Any) => ({ storeyId: f.storeyId, point: { x: 0, y: 0 } });
  it('navrh-p2b-sablony: zrušená volba míry: kus změní tvar jen s hláškou', () => {
    const { f, t } = start();
    const [i] = f.run('item.place', { template: t, ...at(f), params: { tvar: 'b' } });
    const n = notes(f, 'itemTemplate.setParam', { id: t, key: 'tvar', options: ['a', 'c'] });
    expect(f.model.items[i!]!.params.tvar).toBe('a');
    expect(n).toMatch(/tvar/);
  });
  it('navrh-p2b-sablony: odebraná role nedrží materiál', () => {
    const { f, t } = start();
    const [i] = f.run('item.place', { template: t, ...at(f) });
    const typeId = f.model.items[i!]!.typeId;
    const [mat] = f.run('material.duplicate', { materialId: Object.keys(f.model.materials)[0] });
    f.run('itemType.update', { typeId, materials: { q: mat } });
    f.run('itemTemplate.setPart', { id: t, partId: 'k', role: 'r' });
    f.run('itemTemplate.removeRole', { id: t, key: 'q' });
    expect(err(f, 'material.delete', { materialId: mat })).toBe('');
  });
});
