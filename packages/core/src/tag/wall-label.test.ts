// Značka stěny z typu popisky (docs/navrh-editor-popisek.md, etapa P4): obsah, vlastní typ, mazání typu, Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { labelTypeUsage } from '../label/usage.ts';
import { labelList } from '../queries/label-list.ts';
import { labelTypeFields } from '../queries/label-types.ts';
import { wallTagList } from '../queries/tags.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { wallLabelSample, wallLabelSubject, withoutWallTag } from './label-sample.ts';

const P = 'navrh-editor-popisek P4';
const MARK = 'label-wall-mark';
type F = ReturnType<typeof fixture>;

function tagged(count = 1) {
  const f = fixture();
  const walls = [0, 1, 2].slice(0, count).map((i) => f.line(vec(0, i * 3000), vec(4000, i * 3000)));
  const tags = f.run('wallTag.create', { wallIds: walls, viewId: f.viewId }) as Id[];
  return { f, walls, tags };
}
const prims = (f: F, id: Id) =>
  drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id);
const rows = (f: F, id: Id) => prims(f, id).flatMap((p) => (p.kind === 'text' ? [p.text] : []));
const refused = (f: F, name: string, params: unknown) => {
  const r = f.editor.execute(name, params);
  return r.ok ? '' : r.error.message;
};

describe(`${P}/1: značka stěny se kreslí z typu popisky`, () => {
  it(`${P}/1: typ {Značka} / {Tloušťka} ukáže S1 / 300 u všech stěn, Zpět vrátí S1`, () => {
    const { f, tags } = tagged(2);
    expect(tags.map((t) => rows(f, t))).toEqual([['S1'], ['S1']]);
    f.run('labelType.update', { target: 'wall', rows: ['{Značka}', '{Tloušťka}'] });
    expect(tags.map((t) => rows(f, t))).toEqual([
      ['S1', '300'],
      ['S1', '300'],
    ]);
    f.editor.undo();
    expect(rows(f, tags[0]!)).toEqual(['S1']);
  });

  it(`${P}/1: tvar, velikost, písmo a pero má typ; popiska stojí celá vedle líce`, () => {
    const { f, tags } = tagged();
    f.run('labelType.update', { target: 'wall', shape: 'rect', size: 10, pen: 5, fill: '#ffeeaa' });
    const list = prims(f, tags[0]!);
    expect(list.flatMap((p) => (p.kind === 'line' ? [p.stroke.pen] : []))).toEqual([5]);
    // Pod vlastní barvou je podklad, který zakryje kresbu.
    expect(list.flatMap((p) => (p.kind === 'fill' ? [p.color] : [])).at(-1)).toBe('#ffeeaa');
    const scale = f.model.views[f.viewId]!.scale;
    const ys = list.flatMap((p) => (p.kind === 'line' ? p.points.map((q) => q.y) : []));
    expect(Math.max(...ys)).toBeCloseTo(-f.model.display.paperSizes.extensionGap * scale);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(10 * scale);
  });

  it(`${P}/1: pole stěn – název, výška, materiál jádra a U; název bere i {Název}`, () => {
    const { f, walls, tags } = tagged();
    const { fields } = labelTypeFields.run(f.model, { target: 'wall', elementId: walls[0]! }) as {
      fields: { key: string; value: unknown }[];
    };
    const value = (key: string) => fields.find((x) => x.key === key)?.value;
    expect(value('type')).toBe('Zdivo 300');
    expect(value('thickness')).toBe(300);
    expect(String(value('coreMaterial')).length).toBeGreaterThan(2);
    f.run('labelType.update', { target: 'wall', rows: ['{Název}', 'U = {U}'] });
    expect(rows(f, tags[0]!)[0]).toBe('Zdivo 300');
  });

  it(`${P}/1: U ze skladby 1 / (0,17 + d / λ); bez λ je prázdné`, () => {
    const { f, walls } = tagged();
    const type = Object.values(f.model.wallTypes).find((t) => t.name === 'Zdivo 300')!;
    f.run('wall.setProperties', { wallIds: walls, properties: { isExternal: true } });
    const ids = [...new Set(type.bands[0]!.layers.map((l) => l.materialId))];
    const u = () => {
      const { fields } = labelTypeFields.run(f.model, { target: 'wall', elementId: walls[0]! }) as {
        fields: { key: string; value: unknown }[];
      };
      return fields.find((x) => x.key === 'uValue')?.value;
    };
    for (const materialId of ids) f.run('material.update', { materialId, lambda: 0.1 });
    expect(u()).toBeCloseTo(1 / (0.17 + 0.3 / 0.1), 6);
    f.run('material.update', { materialId: ids[0], lambda: null });
    expect(u()).toBe('');
  });
});

describe(`${P}/3: jedna značka jiný typ`, () => {
  it(`${P}/3: label.setType podle stěny i značky; ostatní drží výchozí, null vrátí výchozí`, () => {
    const { f, walls, tags } = tagged(2);
    const [own] = f.run('labelType.create', {
      ...{ target: 'wall', name: 'Značka a tloušťka' },
      rows: ['{Značka}', '{Tloušťka}'],
    }) as [Id];
    f.run('label.setType', { elementIds: [walls[0]], typeId: own });
    expect(tags.map((t) => rows(f, t).length)).toEqual([2, 1]);
    expect(labelTypeUsage(f.model, own).count).toBe(1);
    const list = labelList.run(f.model, { target: 'wall' }) as { typeName: string; from: string }[];
    expect(list.map((r) => [r.typeName, r.from])).toEqual([
      ['Značka a tloušťka', 'own'],
      ['Značka typu', 'default'],
    ]);
    expect(wallTagList.run(f.model, { viewId: f.viewId })[0]?.rows).toEqual(['S1', '300']);
    f.run('label.setType', { labelIds: [tags[0]], typeId: null });
    expect(f.model.wallTags[tags[0]!]).not.toHaveProperty('typeId');
  });

  it(`${P}/3: kopie typu jen pro vybranou značku a výchozí typ pro všechny ostatní`, () => {
    const { f, walls, tags } = tagged(2);
    const [copy] = f.run('labelType.duplicate', { typeId: MARK, elementIds: [walls[1]] }) as [Id];
    expect(f.model.wallTags[tags[1]!]?.typeId).toBe(copy);
    f.run('labelType.update', { typeId: copy, rows: ['{Tloušťka}'] });
    expect(tags.map((t) => rows(f, t))).toEqual([['S1'], ['300']]);
    f.run('labelType.setDefault', { typeId: copy });
    expect(tags.map((t) => rows(f, t))).toEqual([['300'], ['300']]);
  });

  it(`${P}/3: smazaný typ nahradí jiný, značky zůstanou a model je celistvý`, () => {
    const { f, walls, tags } = tagged(2);
    const [copy] = f.run('labelType.duplicate', { typeId: MARK, elementIds: [walls[1]] }) as [Id];
    expect(refused(f, 'labelType.delete', { typeId: copy })).toContain('1 popisek');
    f.run('labelType.delete', { typeId: copy, replaceWith: MARK });
    expect(f.model.wallTags[tags[1]!]).not.toHaveProperty('typeId');
    expect(checkIntegrity(f.model, { errorsOnly: true })).toEqual([]);
    expect(refused(f, 'labelType.delete', { typeId: MARK })).toContain('poslední typ');
  });

  it(`${P}/3: co u stěn nejde, řekne proč: cizí typ, stěna bez značky, čára, posun`, () => {
    const { f, walls, tags } = tagged();
    const bare = f.line(vec(0, 9000), vec(4000, 9000));
    expect(refused(f, 'label.setType', { elementIds: walls, typeId: 'label-door-circle' })).toContain(
      'jiný druh',
    );
    expect(refused(f, 'label.setType', { elementIds: [bare], typeId: MARK })).toContain('wallTag.create');
    expect(refused(f, 'label.add', { elementIds: [bare] })).toContain('wallTag.create');
    expect(refused(f, 'label.setLeader', { elementIds: walls, leader: 'off' })).toContain('čáru nemá');
    expect(refused(f, 'label.move', { labelIds: tags, offset: null })).toContain('wallTag.move');
    expect(refused(f, 'wallTag.create', { wallIds: [bare], viewId: f.viewId, typeId: 'x' })).toContain(
      'neexistuje',
    );
  });
});

describe(`${P}/2: náhled značky na stěně`, () => {
  it(`${P}/2: na vlastní stěně kreslí totéž co výkres; projekt bez stěn má vzorovou`, () => {
    const { f, walls, tags } = tagged();
    const view = f.model.views[f.viewId]!;
    const type = f.model.display.labelTypes?.[MARK];
    expect(type).toBeUndefined();
    f.run('labelType.update', { target: 'wall', rows: ['{Značka}', '{Tloušťka}'] });
    const mark = f.model.display.labelTypes![MARK]!;
    const own = wallLabelSubject(f.model, walls[0]!);
    const sample = wallLabelSample(f.model, view, { type: mark, subject: own, scale: view.scale });
    expect(sample.primitives).toEqual(prims(f, tags[0]!));
    expect(withoutWallTag(sample.primitives, tags[0]!)).toEqual([]);
    const other = wallLabelSubject(f.model, null);
    expect(other.elementId).toBeNull();
    const o = { type: mark, subject: other, scale: view.scale };
    expect(wallLabelSample(f.model, view, o).lines.map((l) => l.text)).toEqual(['S1', '300']);
  });
});
