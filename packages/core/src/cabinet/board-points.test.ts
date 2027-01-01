// Připomínka uživatele 2026-12-26, bod 11: kóta v pohledu se chytí začátku oblouku, krajního bodu obrysu a lamely a jde
// posunout její číslo. Hodnoty ze šikmého pultu ukázky výkresu kusu (deska 2000 × 700 s rohem R 200).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { levelTargets } from '../level-dim/targets.ts';
import { sectionDimView } from '../section-dim/draw-all.ts';
import type { SectionDimension } from '../section-dim/types.ts';
import { sectionDimValue } from '../section-dim/points.ts';
import { sideTargets } from '../section-dim/value.ts';
import type { Section } from '../section/types.ts';
import { sceneEditor } from '../testing/scene-editor.ts';

const T = 'připomínka 2026-12-26, bod 11';

function setup() {
  const { editor, run } = sceneEditor('vykres-kusu');
  const pult = Object.values(editor.model.cabinets).find((c) => c.mark === 'V1');
  if (!pult) throw new Error('pult chybí');
  const view = (side: string) =>
    Object.values(editor.model.sections).find(
      (s) => s.piece?.side === side && s.name.includes('pult') && !s.name.includes('Nástavec'),
    ) as Section;
  const top = pult.boards.find((b) => b.outline)?.id as string;
  const dim = (id?: string) => editor.model.sectionDims[id ?? ''] as SectionDimension;
  return { editor, run, pult, view, top, dim };
}

describe(T, () => {
  it(`${T}: vodorovná kóta v půdorysu kusu od začátku oblouku ke kraji desky měří poloměr`, () => {
    const x = setup();
    const s = x.view('top');
    const points = sideTargets(x.editor.model, s).filter(
      (t) => t.ref.side === 'point' && t.ref.boardId === x.top,
    );
    const right = Math.max(...points.map((p) => p.u));
    const arc = points.find((p) => Math.abs(right - p.u - 200) < 0.5);
    expect(arc).toBeDefined();
    const [id] = x.run('sectionDim.create', {
      sectionId: s.id,
      a: arc?.ref,
      b: { kind: 'side', elementId: x.pult.id, side: 'right', boardId: x.top },
      offset: -300,
    });
    expect(sectionDimValue(x.editor.model, s, x.dim(id))).toBeCloseTo(200, 3);
    expect(checkIntegrity(x.editor.model).filter((i) => i.kind === 'dangling-ref')).toEqual([]);
    // Posun a otočení pultu v místnosti kótu nezmění.
    x.run('cabinet.update', { cabinetId: x.pult.id, position: { x: 2500, y: 2500 }, angle: 77 });
    expect(sectionDimValue(x.editor.model, x.view('top'), x.dim(id))).toBeCloseTo(200, 3);
  });

  it(`${T}: svislá kóta v půdorysu kusu jde ke konci oblouku`, () => {
    const x = setup();
    const s = x.view('top');
    const zs = levelTargets(x.editor.model, s.id).filter(
      (t) => t.ref.kind === 'board' && t.ref.edge === 'point',
    );
    const low = Math.min(...zs.map((t) => t.z));
    const arc = zs.find((t) => Math.abs(t.z - low - 200) < 0.5);
    const base = zs.find((t) => t.z === low);
    const [id] = x.run('sectionDim.create', { sectionId: s.id, a: base?.ref, b: arc?.ref, offset: 3000 });
    expect(sectionDimValue(x.editor.model, s, x.dim(id))).toBeCloseTo(200, 3);
  });

  it(`${T}: kóta mezi lamelami měří rozteč a po zrušení obkladu zmizí`, () => {
    const x = setup();
    const s = x.view('front');
    const slat = (k: number) => ({
      kind: 'side',
      elementId: x.pult.id,
      side: 'left',
      boardId: `slat:l1:${k}`,
    });
    expect(sideTargets(x.editor.model, s).some((t) => t.ref.boardId === 'slat:l1:3')).toBe(true);
    const [id] = x.run('sectionDim.create', { sectionId: s.id, a: slat(3), b: slat(4), offset: -200 });
    const pitch = sectionDimValue(x.editor.model, s, x.dim(id)) ?? 0;
    expect(pitch).toBeGreaterThan(20);
    expect(pitch).toBeLessThan(80);
    x.run('cabinet.deleteSlats', { cabinetId: x.pult.id, id: 'l1' });
    expect(x.editor.model.sectionDims[id ?? '']).toBeUndefined();
  });

  it(`${T}: číslo kóty jde posunout i mimo kótu, čára se pod ně prodlouží, 0 ho vrátí doprostřed`, () => {
    const x = setup();
    const s = x.view('front');
    const side = (edge: string) => ({ kind: 'side', elementId: x.pult.id, side: edge, boardId: x.top });
    const [id = ''] = x.run('sectionDim.create', {
      sectionId: s.id,
      a: side('left'),
      b: side('right'),
      offset: -500,
    });
    const seen = () => sectionDimView(x.editor.model, s, x.dim(id));
    const [mid, lines] = [seen()?.at, seen()?.prims.length ?? 0];
    x.run('sectionDim.update', { dimId: id, textShift: 1300 });
    expect(seen()?.at).toEqual({ x: (mid?.x ?? 0) + 1300, y: mid?.y });
    expect(seen()?.prims).toHaveLength(lines + 1);
    x.run('sectionDim.update', { dimId: id, locked: true });
    expect(x.editor.execute('sectionDim.update', { dimId: id, textShift: 5 }).ok).toBe(false);
    x.run('sectionDim.update', { dimId: id, locked: false });
    x.run('sectionDim.update', { dimId: id, textShift: 0 });
    expect(x.dim(id).textShift).toBeUndefined();
    expect(seen()?.at).toEqual(mid);
  });
});
