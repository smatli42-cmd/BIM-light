// Vlastní šablona předmětu: export, krok míry, uložení, zaoblení, přejmenování (revize 2026-12-24 RN-16 až RN-24).
import { describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import type { CustomTemplateDef } from './custom-types.ts';
import { fixture } from '../testing/fixture.ts';
import { COFFEE_TABLE } from './example.ts';
import { TRAPEZOID_FRAME } from './example-parts.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const err = (f: { editor: { execute(n: string, p: unknown): Any } }, n: string, p: unknown): string => {
  const r = f.editor.execute(n, p);
  return r.ok ? '' : r.error.message;
};
const VASE: CustomTemplateDef = {
  name: 'Váza',
  markPrefix: 'V',
  function: 'furniture',
  mounts: ['faceTop'],
  params: [{ key: 'd', label: 'Průměr', unit: 'mm', default: 200, min: 50, max: 950, step: 100 }],
  roles: [{ key: 'r', label: 'Sklo' }],
  parts: [
    {
      id: 'v',
      name: 'Váza',
      role: 'r',
      shape: { kind: 'box' },
      x: '0',
      y: '0',
      z: '0',
      dx: 'd',
      dy: 'd',
      dz: '300',
    },
  ],
};

describe('navrh-p2b-sablony: úpravy vlastní šablony', () => {
  it('navrh-p2b-sablony: export šablony s from jde naimportovat', () => {
    const def: CustomTemplateDef = {
      ...VASE,
      mounts: ['free'],
      roles: [{ key: 'r', label: 'Dřevo' }],
      parts: [
        VASE.parts[0]!,
        {
          id: 'o',
          name: 'Otvor',
          role: 'odečíst',
          from: ['v'],
          shape: { kind: 'box' },
          x: '10',
          y: '10',
          z: '10',
          dx: '50',
          dy: '50',
          dz: '400',
        },
      ],
    };
    const p = project(1);
    const [tid] = p.run('itemTemplate.create', { definition: def });
    const ex = p.query<{ file: unknown }>('itemTemplate.export', { templateId: tid });
    const t = project(2);
    expect(err(t, 'itemTemplate.import', { file: ex.file })).toBe('');
  });
  it('navrh-p2b-sablony: přejmenování převzaté míry bez takes: podnož dál sleduje stůl', () => {
    const f = fixture();
    const { takes: _t, ...plain } = TRAPEZOID_FRAME;
    const [tpl] = f.run('itemTemplate.create', { definition: plain });
    const [id] = f.run('cabinet.createTable', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      width: 1800,
      depth: 800,
      height: 750,
      basePart: { template: tpl },
    });

    const key = plain.params[0]!.key;
    const size = () => {
      const parts: Any[] = cabinetCustomParts(f.model, f.model.cabinets[id!]!) as Any;
      return parts.map((p) => p.params ?? p.shape?.width ?? Object.keys(p));
    };
    f.run('itemTemplate.setParam', { id: tpl, key, newKey: 'délka', label: 'Délka' });
    f.run('cabinet.setTable', { cabinetId: id, width: 2400 });

    expect(size()[0]).toBe(2300);
  });
  it('navrh-p2b-sablony: setFormula shape.r na válci ho nezmění na kvádr', () => {
    const f = fixture();
    const def: CustomTemplateDef = {
      ...VASE,
      mounts: ['free'],
      parts: [{ ...VASE.parts[0]!, shape: { kind: 'cylinder', axis: 'z' } as Any }],
    };
    const [id] = f.run('itemTemplate.create', { definition: def });
    f.editor.execute('itemTemplate.setFormula', { id, path: 'parts.v.shape.r', formula: '10' });
    expect(f.model.itemTemplates[id!]!.parts[0]!.shape.kind).toBe('cylinder');
  });
  it('navrh-p2b-sablony: šablona faceTop: po smazání hostitele jde dál upravit', () => {
    const f = fixture();
    const [tb] = f.run('cabinet.createTable', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      width: 1600,
      depth: 800,
      height: 750,
      base: 'frame',
      template: 'rhs-40x40',
    });
    const [t] = f.run('itemTemplate.create', { definition: VASE });
    const [it] = f.run('item.place', {
      template: t,
      storeyId: f.storeyId,
      point: { x: 800, y: 400 },
      mount: { kind: 'face' },
    });
    f.run('selection.delete', { cabinetIds: [tb] });
    expect(f.model.items[it!]?.mount?.kind).toBeUndefined();
    expect(err(f, 'itemTemplate.setParam', { id: t, key: 'd', default: 300 })).toBe('');
  });
  it('navrh-p2b-sablony: šablona faceTop bez mount nad zemí', () => {
    const f = fixture();
    const [t] = f.run('itemTemplate.create', { definition: VASE });
    err(f, 'item.place', { template: t, storeyId: f.storeyId, point: { x: 800, y: 400 } });
    expect(err(f, 'itemTemplate.setParam', { id: t, key: 'd', default: 300 })).toBe('');
  });
  it('navrh-p2b-sablony: krok × mez: hodnota 950 je v rozsahu', () => {
    const f = fixture();
    const [t] = f.run('itemTemplate.create', { definition: { ...VASE, mounts: ['free'] } });
    expect(
      err(f, 'item.place', { template: t, storeyId: f.storeyId, point: { x: 0, y: 0 }, params: { d: 950 } }),
    ).toBe('');
  });
  it('navrh-p2b-sablony: kontrola 0.1 + 0.2 <= 0.3', () => {
    const d: CustomTemplateDef = {
      ...COFFEE_TABLE,
      checks: [
        { formula: '0.1 + 0.2 <= 0.3', message: 'x' },
        { formula: 'floor(0.3/0.1) = 3', message: 'y' },
      ],
    };
    expect(evaluateTemplate(d, {}).failed).toEqual([]);
  });
});
