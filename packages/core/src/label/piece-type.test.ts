// Vlastní typ popisky patří kusu (docs/navrh-editor-popisek.md, kap. 10) a okolí popisek: schránka do jiného
// projektu, zrušení vazby, příkazy 2D kresby (kontrola rozdílu P1 a P2, 2026-12-22).
import { describe, expect, it } from 'vitest';
import { errors, pack, project, type Project } from '../clipboard/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { labelList } from '../queries/label-types.ts';

const P = 'navrh-editor-popisek P1 (kontrola rozdílu)';
const CIRCLE = 'label-furniture-circle';
const SIZE = 'label-furniture-size';
const TEXT = 'label-furniture-text';

const cabinet = (p: Project, x: number, width = 600) =>
  p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: vec(x, 2000),
    ...{ width, height: 720, depth: 560, doors: 1 },
  })[0] as Id;
const elevation = (p: Project) =>
  p.run('section.create', {
    ...{ start: vec(0, 0), end: vec(6000, 0), direction: 'left', kind: 'elevation', name: 'P' },
  })[0] as Id;
const typesOf = (p: Project, elementId: Id) =>
  (labelList.run(p.model, { elementId }) as { typeId: string }[]).map((l) => l.typeId);
const linkType = (p: Project, id: Id) => {
  const s = p.model.drafts[id]?.shape;
  return s?.kind === 'label' ? s.link?.typeId : undefined;
};

describe(`${P}: popiska mimo svůj projekt`, () => {
  it(`${P}: kus s popiskou vlastního typu jde vložit do jiného projektu a typ jde s ním (P4/4)`, () => {
    const p = project(1);
    const a = cabinet(p, 1000);
    const [label] = p.run('label.add', { elementIds: [a] }) as [Id];
    p.run('labelType.duplicate', { typeId: SIZE, labelIds: [label] });
    const pkg = pack(p, { ids: [a, label] });
    const t = project(2);
    t.run('clipboard.paste', { package: pkg, storeyId: t.storeyId, point: vec(3000, 3000) });
    const [draft] = Object.values(t.model.drafts);
    expect(Object.keys(t.model.cabinets)).toHaveLength(1);
    const own = linkType(t, draft!.id);
    expect(t.model.display.labelTypes?.[own!]?.name).toBe('Kolečko a rozměr (2)');
    expect(errors(t.model)).toEqual([]);
  });

  it(`${P}: zrušená vazba nechá text, který je vidět, na jednom řádku`, () => {
    const p = project(1);
    const [label] = p.run('label.add', { elementIds: [cabinet(p, 1000)] }) as [Id];
    p.run('labelType.update', { target: 'furniture', rows: ['{Označení}', '{Šířka} × {Hloubka}'] });
    p.run('draft.update', { draftIds: [label], link: null });
    expect(p.model.drafts[label]?.shape).toMatchObject({ kind: 'label', text: 'A01 – 600 × 560' });
    expect(p.model.drafts[label]?.shape).not.toHaveProperty('link');
  });
});

describe(`${P}: stejný kus, stejný typ`, () => {
  it(`${P}: typ zadaný příkazem 2D kresby dostanou i popisky kusu na jiných výkresech`, () => {
    const p = project(1);
    const a = cabinet(p, 1000);
    const [plan] = p.run('label.add', { elementIds: [a] }) as [Id];
    p.run('label.add', { elementIds: [a], sectionId: elevation(p) });
    p.run('draft.update', { draftIds: [plan], link: { elementId: a, typeId: TEXT } });
    expect(typesOf(p, a)).toEqual([TEXT, TEXT]);
    const at = vec(3000, 500);
    const shape = { kind: 'label', tip: at, elbow: at, text: '', link: { elementId: a, typeId: SIZE } };
    p.run('draft.create', { storeyId: p.storeyId, shape });
    expect(typesOf(p, a)).toEqual([SIZE, SIZE, SIZE]);
  });

  it(`${P}: Popsat všechen nábytek s typem nemění kusy, které popisku už mají`, () => {
    const p = project(1);
    const [a, b] = [cabinet(p, 1000), cabinet(p, 2500, 900)];
    const [label] = p.run('label.add', { elementIds: [a] }) as [Id];
    p.run('label.setType', { labelIds: [label], typeId: TEXT });
    p.run('label.addAll', { storeyId: p.storeyId, typeId: SIZE });
    expect(typesOf(p, a)).toEqual([TEXT]);
    expect(typesOf(p, b)).toEqual([SIZE]);
  });

  it(`${P}: náhrada smazaného typu výchozím typem sleduje výchozí i po jeho změně`, () => {
    const p = project(1);
    const a = cabinet(p, 1000);
    const [label] = p.run('label.add', { elementIds: [a] }) as [Id];
    p.run('label.setType', { labelIds: [label], typeId: TEXT });
    p.run('labelType.delete', { typeId: TEXT, replaceWith: CIRCLE });
    expect(linkType(p, label)).toBeUndefined();
    p.run('labelType.setDefault', { typeId: SIZE });
    expect(typesOf(p, a)).toEqual([SIZE]);
  });
});
