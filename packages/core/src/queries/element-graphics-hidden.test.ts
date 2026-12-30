// Revize vzhledu 30. 12. 2026: „proč“ u prvku skrytého přímo v pohledu říká pravdu, i ve 3D.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { elementGraphics } from './element-graphics.ts';

const R = 'základ 11 (revize 2026-12-30-vzhled-a-3d)';

interface Answer {
  effect: { visible: boolean };
  why: { visible: { level: number; source: string } };
  items: { visible: boolean }[];
}

describe(`${R}: „proč“ u skrytého prvku`, () => {
  const scene = () => {
    const f = fixture();
    const elementId = f.line({ x: 0, y: 0 }, { x: 5000, y: 0 });
    const other = f.line({ x: 0, y: 4000 }, { x: 5000, y: 4000 });
    const why = (viewId: string) => elementGraphics.run(f.model, { elementId, viewId }) as Answer;
    return { f, elementId, other, why };
  };

  it(`${R}: skrytí v pohledu, dočasné skrytí i izolace jsou v odpovědi`, () => {
    const { f, elementId, other, why } = scene();
    const viewId = f.viewId;
    expect(why(viewId).effect.visible).toBe(true);
    f.run('view.hideElements', { viewId, elementIds: [elementId] });
    expect(why(viewId)).toMatchObject({ effect: { visible: false }, why: { visible: { level: 6 } } });
    expect(why(viewId).why.visible.source).toContain('skrytý v pohledu');
    expect(why(viewId).items.some((i) => i.visible)).toBe(false);
    f.run('view.unhideElements', { viewId, elementIds: [elementId] });
    f.run('view.isolateTemporary', { viewId, elementIds: [other] });
    expect(why(viewId).why.visible.source).toContain('jen vybrané prvky');
  });

  it(`${R}: dotaz umí i 3D pohled`, () => {
    const { f, why } = scene();
    expect(why(Object.keys(f.model.views3d)[0]!).effect.visible).toBe(true);
  });
});
