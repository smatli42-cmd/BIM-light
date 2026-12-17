// AI scénář – styly čel (navrh-atyp-nabytek-2, A3 bod 5 – A3c): kuchyňská skříňka jen JSON voláními
// z registru – styl ze šablony (frontStyle.create), přiřazení dvířkům a čelům zásuvek (cabinet.setFrontStyle),
// úprava stylu jednou pro všechna čela (frontStyle.update); dotaz frontStyle.list ukáže, kdo styl používá,
// výpis cabinet.parts vlysy a výplň.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 / A3 5';

interface Parts {
  parts: { name: string; length: number; width: number; thickness: number; count: number; note: string }[];
}
interface Styles {
  styles: { id: string; name: string; stile: number; usedBy: { cabinetId: string; fields: number }[] }[];
  templates: { key: string }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: skříňka se zásuvkami a dvířky ve stylu „Rámová – dub“; úprava stylu změní všechna čela`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 300, y: 300 },
        ...{ width: 600, height: 900, depth: 560, shelves: 0, doors: 0 },
      })[0],
    );
    c.ai.call('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', count: 2 });
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [0], front: 'drawers', drawers: 2 });
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door', hinge: 'right' });
    const lib = c.ai.call<Styles>('frontStyle.list', {});
    expect(lib.templates.map((t) => t.key)).toContain('ramove-dub');
    const style = must(c.ai.call<string[]>('frontStyle.create', { template: 'ramove-dub' })[0]);
    for (const path of [[0], [1]])
      c.ai.call('cabinet.setFrontStyle', { cabinetId: id, path, styleId: style });
    const used = c.ai.call<Styles>('frontStyle.list', {}).styles.find((s) => s.id === style);
    expect(used).toMatchObject({ name: 'Rámová – dub', stile: 60, usedBy: [{ cabinetId: id, fields: 2 }] });
    const parts = () => must(c.ai.call<Parts[]>('cabinet.parts', { cabinetId: id })[0]).parts;
    const stiles = parts().filter((p) => p.name === 'vlys svislý');
    expect(stiles.reduce((n, p) => n + p.count, 0)).toBe(6); // dvířka + 2 čela zásuvek
    expect(parts().filter((p) => p.name === 'výplň deska')).toHaveLength(2);
    c.ai.call('frontStyle.update', { styleId: style, stile: 70, rail: 70, joint: 'butt', tenon: 10 });
    const rails = parts().filter((p) => p.name === 'vlys vodorovný');
    expect(rails.every((p) => p.width === 70 && p.note.includes('čep 10'))).toBe(true);
  });
});
