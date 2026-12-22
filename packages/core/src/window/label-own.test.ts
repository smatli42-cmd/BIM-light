// Vlastní typ popisky u jednoho okna (docs/navrh-editor-popisek.md, P3; STAV-interier, Rozhodl Code P3/1 a 8):
// drží při záměně typu okna i při kopii, do cizího projektu se neznámý typ nepřenese.
import { describe, expect, it } from 'vitest';
import { errors, pack, project, type Project } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { labelValues } from '../label/fields.ts';
import type { Model } from '../model/types.ts';
import { labelList } from '../queries/label-types.ts';

const P = 'navrh-editor-popisek P3';

interface Row {
  elementId: Id;
  typeName: string;
  rows: string[];
  leader: boolean;
}
const row = (m: Model, id: Id) =>
  (labelList.run(m, { target: 'window' }) as Row[]).find((r) => r.elementId === id);

/** Stěna s oknem, které má vlastní typ popisky „Rámeček“ a vypnutou čáru. */
function withOwnType(p: Project) {
  const [wall] = p.run('wall.create', {
    storeyId: p.storeyId,
    typeId: Object.values(p.model.wallTypes).find((t) => t.name === 'Zdivo 300')?.id,
    path: { kind: 'line', start: vec(0, 0), end: vec(8000, 0) },
  }) as [Id];
  const place = (x: number) =>
    p.run('window.place', { wallId: wall, template: 'okno-1k', center: vec(x, 0) })[0] as Id;
  const [w1, w2] = [place(2000), place(5000)];
  const [box] = p.run('labelType.create', { target: 'window', name: 'Rámeček', shape: 'rect' }) as [Id];
  p.run('label.setType', { elementIds: [w1], typeId: box });
  p.run('label.setLeader', { elementIds: [w1], leader: 'off' });
  return { wall, w1, w2, box };
}
const fillOf = (p: Project, id: Id) => p.model.openings[id]?.fill;

describe(`${P}: vlastní typ popisky patří kusu`, () => {
  it(`${P}: záměna typu okna nechá typ popisky i čáru, výměna za dveře ne`, () => {
    const p = project(1);
    const { w1, box } = withOwnType(p);
    p.run('opening.setFill', { openingIds: [w1], template: 'okno-2k' });
    expect(fillOf(p, w1)).toMatchObject({ labelTypes: { 'window.tag': box }, tagLeader: false });
    expect(row(p.model, w1)).toMatchObject({ typeName: 'Rámeček', leader: false });
    p.run('opening.setFill', { openingIds: [w1], template: 'dvere-1k' });
    expect(fillOf(p, w1)).not.toHaveProperty('labelTypes');
    expect(fillOf(p, w1)).not.toHaveProperty('tagLeader');
  });

  it(`${P}: okno vložené do jiného projektu si typ vezme s sebou (P4/4), ve stejném projektu si ho nechá`, () => {
    const p = project(1);
    const { wall, w1, box } = withOwnType(p);
    const pkg = pack(p, { wallIds: [wall] });
    const boxed = (m: Model) => Object.values(m.openings).filter((o) => o.fill?.labelTypes);

    p.run('clipboard.paste', { package: pkg, storeyId: p.storeyId, vector: vec(0, 9000) });
    expect(boxed(p.model).map((o) => o.fill?.labelTypes?.['window.tag'])).toEqual([box, box]);

    const t = project(2);
    t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId });
    expect(Object.values(t.model.openings)).toHaveLength(2);
    expect(boxed(t.model)).toHaveLength(1);
    const names = (labelList.run(t.model, { target: 'window' }) as Row[]).map((r) => r.typeName);
    expect(names.sort()).toEqual(['Kolečko', p.model.display.labelTypes?.[box]?.name].sort());
    expect(errors(t.model)).toEqual([]);
    expect(fillOf(p, w1)?.labelTypes).toEqual({ 'window.tag': box });
  });

  it(`${P}: otvor s chybějící stěnou nesebere popisky ostatním`, () => {
    const p = project(1);
    const { w1, w2 } = withOwnType(p);
    const o = p.model.openings[w1]!;
    const broken: Model = {
      ...p.model,
      openings: { ...p.model.openings, [w1]: { ...o, hostId: 'neni' } },
    };
    const source = labelValues(broken, 'window', w2);
    expect(source?.['tag']).toBe('O02');
  });
});
