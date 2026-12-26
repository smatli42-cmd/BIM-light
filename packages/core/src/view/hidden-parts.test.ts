// Připomínka uživatele 2026-12-26, bod 8: v pohledu jde u jednoho kusu vypnout čárkované zakryté dílce.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from '../section/draw.ts';
import type { Section } from '../section/types.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { drawView } from './draw-view.ts';
import { hiddenPartsShown } from './hidden-parts.ts';

const T = 'připomínka 2026-12-26, bod 8';

function setup() {
  const { editor, run } = sceneEditor('vykres-kusu');
  const by = (mark: string) =>
    Object.values(editor.model.cabinets).find((c) => c.mark === mark)?.id as string;
  const [pult, skrin] = [by('V1'), by('S1')];
  const dashed = (ps: readonly Primitive[], id: string) =>
    ps.filter((p) => p.kind === 'line' && p.source.elementId === id && p.stroke.lineType.startsWith('dashed'))
      .length;
  const planId = Object.keys(editor.model.views)[0] as string;
  const plan = () => drawView(editor.model, planId).primitives;
  return { editor, run, pult, skrin, dashed, planId, plan };
}

describe(T, () => {
  it(`${T}: vypnutí platí jen pro zadaný kus a jen v zadaném půdorysu, null ho vrátí podle stylu`, () => {
    const x = setup();
    const before = { pult: x.dashed(x.plan(), x.pult), skrin: x.dashed(x.plan(), x.skrin) };
    expect(before.pult).toBeGreaterThan(0);
    x.run('view.setHiddenParts', { viewId: x.planId, elementIds: [x.pult], shown: false });
    expect(x.dashed(x.plan(), x.pult)).toBe(0);
    expect(x.dashed(x.plan(), x.skrin)).toBe(before.skrin);
    expect(hiddenPartsShown(x.editor.model, x.planId, x.pult)).toBe(false);
    x.run('view.setHiddenParts', { viewId: x.planId, elementIds: [x.pult], shown: null });
    expect(x.dashed(x.plan(), x.pult)).toBe(before.pult);
    expect(x.editor.model.views[x.planId]?.elementOverrides).toEqual({});
  });

  it(`${T}: totéž v pohledu výkresu kusu`, () => {
    const x = setup();
    const top = () => Object.values(x.editor.model.sections).find((s) => s.piece?.side === 'top') as Section;
    const lines = () => x.dashed(drawSection(x.editor.model, top().id).primitives, x.pult);
    expect(lines()).toBeGreaterThan(0);
    x.run('view.setHiddenParts', { viewId: top().id, elementIds: [x.pult], shown: false });
    expect(lines()).toBe(0);
    expect(hiddenPartsShown(x.editor.model, x.planId, x.pult)).toBe(true);
  });
});
