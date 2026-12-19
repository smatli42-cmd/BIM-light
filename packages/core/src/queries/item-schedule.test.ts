// Data pro výkaz nábytku (navrh-p2b-sablony 9, PS8): kus nese šablonu, typ, označení, obal, míry (kus
// přebíjí typ) a materiály rolí podle názvu; sloupce jsou míry šablon.
import { describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';

const P = 'navrh-p2b-sablony / PS8';

interface Row {
  itemId: string;
  template: string;
  type: string;
  mark: string;
  size: { width: number; depth: number; height: number };
  values: Record<string, unknown>;
  materials: Record<string, string | null>;
}

describe(`${P}: data pro výkaz`, () => {
  it(`${P}: kus má šablonu, označení, obal, míry (kus přebíjí typ) a sloupce měr`, () => {
    const p = project(1);
    const [tid] = p.run('itemTemplate.create', { definition: COFFEE_TABLE });
    const [a] = p.run('item.place', { template: tid, storeyId: p.storeyId, point: vec(0, 0) });
    const [b] = p.run('item.place', {
      template: tid,
      storeyId: p.storeyId,
      point: vec(2000, 0),
      params: { šířka: 1500 },
    });
    const r = p.query<{ columns: { key: string; label: string }[]; rows: Row[] }>('item.schedule', {});
    expect(r.columns.map((c) => c.key)).toEqual(COFFEE_TABLE.params.map((x) => x.key));
    const row = (id: unknown) => r.rows.find((x) => x.itemId === id) as Row;
    expect(row(a).template).toBe(COFFEE_TABLE.name);
    expect(row(a).mark).toMatch(/\S/);
    expect(row(a).mark).not.toBe(row(b).mark);
    expect(row(b).values['šířka']).toBe(1500);
    expect(row(b).size.width).toBe(1500);
    expect(Object.keys(row(a).materials).sort()).toEqual(COFFEE_TABLE.roles.map((x) => x.key).sort());
  });
});
