// Písmo, velikost a barva textu a popisky (připomínka uživatele 2026-12-12: „u textu nejde menit pismo,
// velikost pisma, barva pisma … popiska take nejde menit barva a pismo velikost“); výchozí výška a písmo ze
// stylu (koordinátor: patří do stylu jako ostatní anotace).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { TEXT_DEFAULTS } from '../style/text-settings.ts';
import { fixture } from '../testing/fixture.ts';
import { textBox } from './text.ts';

const P = 'připomínka uživatele 2026-12-12 / text a popiska';

function scene() {
  const f = fixture();
  const [sid] = f.run('section.create', {
    start: vec(-500, -1000),
    end: vec(1500, -1000),
    kind: 'elevation',
  });
  const sec = f.model.sections[sid as string]!;
  return { f, sid: sid as string, styleId: sec.styleId };
}

const own = (ps: readonly Primitive[], id: unknown) => ps.filter((p) => p.source.elementId === id);
const textOf = (ps: readonly Primitive[], id: unknown) =>
  own(ps, id).find((p): p is Extract<Primitive, { kind: 'text' }> => p.kind === 'text');

describe(P, () => {
  it(`${P}: výchozí výška 2,5 mm a písmo stylu; styl je mění pro nové texty a texty bez vlastního písma`, () => {
    const { f, sid, styleId } = scene();
    expect(TEXT_DEFAULTS).toEqual({ height: 2.5, fontFamily: null });
    const [a] = f.run('draft.create', { sectionId: sid, shape: { kind: 'text', at: vec(0, 0), text: 'A' } });
    expect(f.model.drafts[a as string]!.shape).toMatchObject({ height: 2.5 });
    f.run('display.setItems', {
      styleId,
      items: { 'text.draft': { options: { size: 3.5, font: 'Arial' } } },
    });
    const [b] = f.run('draft.create', {
      sectionId: sid,
      shape: { kind: 'text', at: vec(0, 500), text: 'B' },
    });
    expect(f.model.drafts[b as string]!.shape).toMatchObject({ height: 3.5 });
    // Písmo bez vlastního = písmo textů stylu, u obou textů.
    const ps = drawSection(f.model, sid).primitives;
    expect([textOf(ps, a)?.font, textOf(ps, b)?.font]).toEqual(['Arial', 'Arial']);
  });

  it(`${P}: písmo, velikost, tučně, kurzíva, barva a zarovnání u více vybraných textů najednou (jeden krok Zpět)`, () => {
    const { f, sid } = scene();
    const ids = ['A', 'B'].map(
      (t, i) =>
        f.run('draft.create', { sectionId: sid, shape: { kind: 'text', at: vec(0, i * 500), text: t } })[0],
    );
    f.run('draft.update', {
      draftIds: ids,
      font: 'Times New Roman',
      height: 5,
      bold: true,
      italic: true,
      color: '#c00000',
      align: 'center',
    });
    const ps = drawSection(f.model, sid).primitives;
    for (const id of ids)
      expect(textOf(ps, id)).toMatchObject({
        font: 'Times New Roman',
        heightMm: 5,
        bold: true,
        italic: true,
        color: '#c00000',
        align: 'center',
      });
    // Zarovnání na střed: vložný bod uprostřed rámečku textu.
    const s = f.model.drafts[ids[0] as string]!.shape;
    const box = s.kind === 'text' ? textBox(s, 1) : [];
    expect((box[0]!.x + box[1]!.x) / 2).toBeCloseTo(0, 6);
    f.editor.undo();
    expect(textOf(drawSection(f.model, sid).primitives, ids[0])?.bold).toBeUndefined();
  });

  it(`${P}: popiska – barva textu zvlášť od čáry, pero a barva čáry, zakončení šipka / nic`, () => {
    const { f, sid } = scene();
    const [id] = f.run('draft.create', {
      sectionId: sid,
      shape: { kind: 'label', tip: vec(0, 0), elbow: vec(500, 500), text: 'POLICE' },
    });
    f.run('draft.update', {
      draftIds: [id],
      color: '#0000ff',
      pen: 3,
      textColor: '#008000',
      marker: 'arrow',
    });
    let ps = own(drawSection(f.model, sid).primitives, id);
    expect(textOf(ps, id)?.color).toBe('#008000');
    const line = ps.find((p) => p.kind === 'line');
    expect(line?.kind === 'line' && line.stroke.color).toBe('#0000ff');
    expect(ps.some((p) => p.kind === 'fill' && p.source.role === 'šipka popisky')).toBe(true);
    f.run('draft.update', { draftIds: [id], marker: 'none' });
    ps = own(drawSection(f.model, sid).primitives, id);
    expect(ps.some((p) => p.kind === 'fill')).toBe(false);
    // Zarovnání patří jen textu, u popisky se neuloží.
    f.run('draft.update', { draftIds: [id], align: 'right' });
    expect('align' in f.model.drafts[id as string]!.shape).toBe(false);
  });
});
