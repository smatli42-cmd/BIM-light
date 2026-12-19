// Značka přístroje v nábytku ve stylu Elektro a její filtr (navrh-jednotny-predmet J4 3 a 9).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { electroFixture, texts } from './test-helpers.ts';
import { drawView } from '../view/draw-view.ts';

const N = 'navrh-jednotny-predmet J4';

function scene(style = 'Elektro') {
  const f = electroFixture(style);
  f.run('cabinet.createTable', {
    storeyId: f.storeyId,
    point: { x: 1000, y: 1000 },
    ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
  });
  const block = f.run('item.place', {
    template: 'powerBlock',
    storeyId: f.storeyId,
    point: { x: 1800, y: 1715 },
  })[0]!;
  return { f, block };
}
const glyph = (f: ReturnType<typeof scene>['f'], id: string): Primitive[] =>
  drawView(f.model, f.viewId).primitives.filter(
    (p) => p.source.elementId === id && /elektro/.test(p.source.role ?? ''),
  );

describe(`${N} – přístroj v nábytku v půdorysu`, () => {
  it(`${N} 3: ve stylu Elektro má blok zásuvek ČSN značku v barvě skupiny a popisek výšky +750`, () => {
    const { f, block } = scene();
    const ps = glyph(f, block);
    expect(ps.length).toBeGreaterThan(0);
    const group = f.model.electroGroups[f.model.electroTypes['et-socket']!.groupId]!;
    const stroked = ps.find((p) => p.kind === 'line');
    expect(stroked && stroked.kind === 'line' && stroked.stroke.color).toBe(group.color);
    expect(texts(ps)).toContain('+750');
    expect(Object.keys(f.model.electroElements)).toHaveLength(0);
  });

  it(`${N} 3: styl Projekt elektro nekreslí – blok má jen obrys předmětu`, () => {
    const { f, block } = scene('Projekt');
    expect(glyph(f, block)).toEqual([]);
    expect(drawView(f.model, f.viewId).primitives.some((p) => p.source.elementId === block)).toBe(true);
  });

  it(`${N} 9: položka kresby „Přístroje v nábytku“ značky ve stylu Elektro skryje, zásuvky na stěně zůstanou`, () => {
    const { f, block } = scene();
    const wall = f.run('electro.create', {
      typeId: 'et-socket',
      wallId: f.wallId,
      offset: 3000,
      side: 'ref',
    })[0]!;
    const styleId = f.model.views[f.viewId]!.styleId;
    f.run('display.setItems', { styleId, items: { 'electro.inFurniture': { visible: false } } });
    expect(glyph(f, block)).toEqual([]);
    expect(glyph(f, wall).length).toBeGreaterThan(0);
  });
});
