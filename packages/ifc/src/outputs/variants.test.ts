// Export IFC píše jen hlavní model (základ 2): co je ve variantě, v souboru není, ani když jeho hostitel je.
import { describe, expect, it } from 'vitest';
import type { Model } from '@bim-light/core';
import { sequentialIds } from '../../../core/src/ids/index.ts';
import { fixture } from '../../../core/src/testing/fixture.ts';
import { buildSample, findSample } from '../../../core/src/samples/index.ts';
import { exportIfcReport } from '../export.ts';
import { modelGlobalId } from '../guid.ts';

const N = 'základ 2 / IFC jen hlavní model';
const VARIANT = { kind: 'variant', setId: 's', variantId: 'v' } as const;
const TABLES = [
  ...['elements', 'rooms', 'footings', 'cabinets', 'worktops', 'furnitureAssemblies'],
  ...['ceilings', 'drains', 'railings', 'stairs', 'items', 'slabOpenings', 'electroElements'],
] as const;
type Item = { id: string; variant?: unknown; hostIds?: readonly string[]; hostId?: string };
type Tables = Record<string, Record<string, Item> | undefined>;

/** Zapsané prvky podle tabulky a kategorie. */
function written(m: Model): Map<string, string[]> {
  const text = exportIfcReport(m).text;
  const out = new Map<string, string[]>();
  for (const t of TABLES)
    for (const x of Object.values((m as unknown as Tables)[t] ?? {})) {
      if (!text.includes(`'${modelGlobalId(x.id)}'`)) continue;
      const key = `${t} ${(x as { category?: string }).category ?? ''}`;
      out.set(key, [...(out.get(key) ?? []), x.id]);
    }
  return out;
}

const SAMPLES = ['schodiste-z3', 'zaklady-odskoky', 'stresni-okna', 'linka-spotrebice', 'podhledy-urovne'];

describe(N, () => {
  it.each(SAMPLES)(`${N}: první prvek každého druhu ve variantě ze souboru zmizí – %s`, (key) => {
    const m = buildSample(findSample(key)!, sequentialIds());
    const all = written(m);
    expect(all.size).toBeGreaterThan(0);
    for (const [kind, ids] of all) {
      const [table = ''] = kind.split(' ');
      const id = ids[0]!;
      const list = (m as unknown as Tables)[table]!;
      const changed = { ...m, [table]: { ...list, [id]: { ...list[id]!, variant: VARIANT } } } as Model;
      const left = [...written(changed).values()].flat();
      expect(left.includes(id), `${kind} ${id}`).toBe(false);
    }
  });
});

describe('základ 8 / rozměry v IFC', () => {
  it('základ 8 / rozměry v IFC: pracovní deska má délku, hloubku a tloušťku jako v projektu', () => {
    const f = fixture();
    const at = { storeyId: f.storeyId, point: { x: 0, y: 0 } };
    const [cabinetId] = f.run('cabinet.create', { ...at, width: 900, depth: 560, height: 720 });
    f.run('worktop.create', { cabinetIds: [cabinetId], thickness: 38, overhang: { front: 25, back: 0, left: 10, right: 10 } }); // prettier-ignore
    const text = exportIfcReport(f.model).text;
    const [w] = Object.values(f.model.worktops);
    expect(w?.thickness).toBe(38);
    const value = (name: string) =>
      text
        .split('\n')
        .filter((l) => l.includes(`IFCPROPERTYSINGLEVALUE('${name}'`))
        .map((l) => Number(/([\d.]+)\),/.exec(l)?.[1]));
    expect(value('NominalLength')).toContain(920);
    expect(value('NominalDepth')).toContain(585);
    expect(value('NominalHeight')).toContain(38);
  });
});
