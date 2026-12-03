import { describe, expect, it } from 'vitest';
import { drawSection } from '../section/draw.ts';
import { allWalls } from '../wall/queries.ts';
import { DrawingCache, PREVIEW_CACHE_LIMIT, sectionDrawingKey, viewDrawingKey } from './cache.ts';
import { houseEditor } from './house.ts';

const ids = (d: { primitives: readonly { source: { elementId?: string } }[] }) =>
  new Set(d.primitives.map((p) => p.source.elementId));

/** Stěna, kterou řez kreslí (její smazání musí být v nové kresbě vidět). */
function drawnWall(h: ReturnType<typeof houseEditor>) {
  const drawn = ids(drawSection(h.editor.model, h.sectionId));
  const wall = allWalls(h.editor.model).find((w) => drawn.has(w.id));
  if (!wall) throw new Error('Řez ukázkového domu nekreslí žádnou stěnu');
  return wall.id;
}

describe('revize 61-2: mezipaměť kresby řezu', () => {
  it('revize 61-2 / a: příkaz, který změní model, řez přepočítá a nová kresba odpovídá novému modelu', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const wallId = drawnWall(h);
    expect(ids(cache.section(h.editor.model, h.sectionId)).has(wallId)).toBe(true);
    const next = h.run('selection.delete', { wallIds: [wallId] });
    const after = cache.section(next, h.sectionId);
    expect(cache.stats.section).toBe(2);
    expect(ids(after).has(wallId)).toBe(false);
    expect(after).toEqual(drawSection(next, h.sectionId));
  });

  it('revize 61-2 / b: Zpět a Znovu vrátí kresbu řezu, která odpovídá modelu po kroku', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const wallId = drawnWall(h);
    const d0 = cache.section(h.editor.model, h.sectionId);
    cache.section(h.run('selection.delete', { wallIds: [wallId] }), h.sectionId);
    h.editor.undo();
    const undone = cache.section(h.editor.model, h.sectionId);
    expect(undone).toEqual(d0);
    expect(undone).toEqual(drawSection(h.editor.model, h.sectionId));
    h.editor.redo();
    const redone = cache.section(h.editor.model, h.sectionId);
    expect(ids(redone).has(wallId)).toBe(false);
    expect(redone).toEqual(drawSection(h.editor.model, h.sectionId));
  });

  it('revize 61-2 / c: jiný řez, měřítko, styl, směr a hloubka řezu kresbu přepočítají', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const id = h.sectionId;
    const first = cache.section(h.editor.model, id);
    const expectRebuilt = (label: string, sectionOf = id) => {
      const builds = cache.stats.section;
      const d = cache.section(h.editor.model, sectionOf);
      expect(cache.stats.section, label).toBe(builds + 1);
      expect(d, label).toEqual(drawSection(h.editor.model, sectionOf));
      return d;
    };
    const other = Object.values(h.editor.model.sections).find((s) => s.id !== id)!;
    expect(expectRebuilt('jiný řez', other.id)).not.toEqual(first);
    const sec = () => h.editor.model.sections[id]!;
    h.run('section.update', { sectionId: id, scale: sec().scale === 100 ? 50 : 100 });
    expect(expectRebuilt('měřítko').scale).toBe(sec().scale);
    const style = Object.values(h.editor.model.display.styles).find((s) => s.id !== sec().styleId)!;
    h.run('section.update', { sectionId: id, styleId: style.id });
    expectRebuilt('styl');
    h.run('section.update', { sectionId: id, direction: sec().direction === 'left' ? 'right' : 'left' });
    expectRebuilt('směr pohledu');
    h.run('section.update', { sectionId: id, presetId: null, depth: 500 });
    expectRebuilt('hloubka');
  });

  it('revize 61-2 / d: opakované překreslení stejného modelu a řezu kresbu nepočítá', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const d = cache.section(h.editor.model, h.sectionId);
    for (let i = 0; i < 50; i++) expect(cache.section(h.editor.model, h.sectionId)).toBe(d);
    expect(cache.stats).toEqual({ view: 0, section: 1, hits: 50 });
  });

  it('revize 61-2 / e: okno řezu a okno půdorysu (i dva řezy) se neovlivní', () => {
    const h = houseEditor();
    const cache = new DrawingCache();
    const other = Object.values(h.editor.model.sections).find((s) => s.id !== h.sectionId)!;
    for (let i = 0; i < 5; i++) {
      cache.view(h.editor.model, h.viewId);
      cache.section(h.editor.model, h.sectionId);
      cache.section(h.editor.model, other.id);
    }
    expect(cache.stats).toMatchObject({ view: 1, section: 2 });
    // Stejné id pro pohled i řez by se nepopletlo: druh je součást klíče.
    expect(sectionDrawingKey('x')).not.toBe(viewDrawingKey('x'));
    // Změna měřítka půdorysu: řez dostane kresbu nového modelu, která je stejná jako předtím.
    const before = cache.section(h.editor.model, h.sectionId);
    h.run('view.setScale', { viewId: h.viewId, scale: 20 });
    expect(cache.section(h.editor.model, h.sectionId)).toEqual(before);
    expect(cache.section(h.editor.model, h.sectionId)).toEqual(drawSection(h.editor.model, h.sectionId));
  });

  it('revize 61-2 / f: kresby řezu se počítají do stejného omezení; náhledy skutečný model nevytlačí', () => {
    const h = houseEditor();
    const cache = new DrawingCache({ limit: 2 });
    const real = h.editor.model;
    for (let i = 0; i < 3; i++) cache.section({ ...real }, h.sectionId);
    expect(cache.size).toBe(2);
    const d = cache.section(real, h.sectionId);
    for (let i = 0; i < PREVIEW_CACHE_LIMIT + 2; i++) cache.section({ ...real }, h.sectionId, true);
    expect(cache.size).toBe(2 + PREVIEW_CACHE_LIMIT);
    const builds = cache.stats.section;
    expect(cache.section(real, h.sectionId)).toBe(d);
    expect(cache.stats.section).toBe(builds);
  });
});
