// Skladba schodiště – pojistky z kontroly kroku K2: materiály dílů v „kde se materiál používá“ a v kontrole
// celistvosti (revize 13-1), skladba jako zdroj pravdy (Rozhodl Code 95), díly téhož druhu se nesmí krýt
// (klíče těles a IFC), díl jen na některých ramenech (`flights`).
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { allStairs, stairGeometry } from '../geometry.ts';
import { stairSolids } from '../solids.ts';

const C7 = 'navrh-schodiste-ai-2-rozhodnuti C7';

type F = Fixture & { id: string };

function stair(shape = 'straight', from = 'zb-deska-obklad'): F {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = f.run('stair.createPreset', { storeyId: f.storeyId, shape, origin: vec(0, 0) });
  f.run('stair.setAssembly', { stairId: id, from });
  return Object.assign(f, { id });
}

const typeOf = (f: F) => {
  const s = allStairs(f.model).find((x) => x.id === f.id);
  return f.model.stairTypes[s?.typeId ?? ''];
};
const material = (f: F, name: string) =>
  f.run('material.create', {
    name,
    category: 'Dřevo',
    color: '#c8a070',
    hatchId: Object.values(f.model.materials)[0]?.hatchId,
  })[0] as Id;
const keys = (f: F) => {
  const s = allStairs(f.model).find((x) => x.id === f.id);
  const g = s && stairGeometry(f.model, s);
  if (!g || typeof g === 'string') throw new Error(String(g));
  return stairSolids(g).map((x) => x.key);
};

describe(`revize 13-1 / ${C7}: materiál dílu skladby`, () => {
  it('revize 13-1: materiál podstupnice se bez náhrady smazat nedá, náhrada ho přepíše', () => {
    const f = stair();
    const [a, b] = [material(f, 'Jasan test'), material(f, 'Jasan náhrada')];
    f.run('stair.setPart', { stairId: f.id, part: 'riser', materialId: a });
    expect(f.editor.execute('material.delete', { materialId: a }).ok).toBe(false);
    f.run('material.delete', { materialId: a, replacementId: b });
    expect(typeOf(f)?.assembly?.parts.find((p) => p.id === 'riser')?.materialId).toBe(b);
    expect(checkIntegrity(f.model).map((i) => i.message)).toEqual([]);
  });

  it('revize 13-1: kontrola celistvosti najde materiál dílu, který neexistuje', () => {
    const f = stair();
    const t = typeOf(f)!;
    const parts = t.assembly!.parts.map((p) => (p.id === 'riser' ? { ...p, materialId: 'nic' } : p));
    const model = {
      ...f.model,
      stairTypes: { ...f.model.stairTypes, [t.id]: { ...t, assembly: { ...t.assembly!, parts } } },
    };
    expect(checkIntegrity(model).some((i) => i.message.includes('assembly.parts[2].materialId'))).toBe(true);
  });
});

describe(`${C7}: skladba je zdroj pravdy`, () => {
  it(`${C7}: stairType.update nemění konstrukci typu se skladbou (jen setPart / setAssembly)`, () => {
    const f = stair();
    const typeId = typeOf(f)!.id;
    for (const p of [{ slabThickness: 250 }, { structure: 'carriage' }, { treads: { thickness: 60 } }]) {
      const r = f.editor.execute('stairType.update', { typeId, ...p });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.message).toMatch(/skladb/);
    }
    expect(f.editor.execute('stairType.update', { typeId, riserMax: 175 }).ok).toBe(true);
  });

  it(`${C7}: druhý díl téhož druhu na stejném rameni se odmítne, na jiném rameni projde`, () => {
    const f = stair('U-landing');
    const twice = f.editor.execute('stair.setPart', { stairId: f.id, part: 'tread-2', kind: 'tread' });
    expect(twice.ok).toBe(false);
    if (!twice.ok) expect(twice.error.message).toMatch(/kryje/);
    f.run('stair.setPart', { stairId: f.id, part: 'tread', flights: [1] });
    f.run('stair.setPart', {
      stairId: f.id,
      part: 'tread-2',
      kind: 'tread',
      flights: [2],
      landings: false,
    });
    const k = keys(f);
    expect(new Set(k).size).toBe(k.length);
  });

  it(`${C7}: díl jen na 1. rameni – na 2. rameni nic z něj není`, () => {
    const f = stair('U-landing');
    f.run('stair.setPart', { stairId: f.id, part: 'riser', flights: [1] });
    const k = keys(f);
    expect(k.some((x) => x.startsWith('run:1:riser:'))).toBe(true);
    expect(k.some((x) => x.startsWith('run:2:riser:'))).toBe(false);
  });
});
