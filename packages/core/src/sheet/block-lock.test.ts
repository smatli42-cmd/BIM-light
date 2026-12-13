// Zámek kresby v razítku (připomínka uživatele 2026-12-13, Revit Pin): obrys nového razítka je zamčený, změna kóty
// posune vždy nezamčený konec; kóta mezi dvěma zamčenými konci se odmítne s vysvětlením. Data vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';

const T = 'připomínka uživatele 2026-12-13 / zámek kresby razítka';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const [blockId, outline] = run('titleBlock.create', { width: 150, height: 25 }) as [string, string];
  const [line] = run('draft.create', {
    titleBlockId: blockId,
    shape: { kind: 'line', a: { x: 40, y: 0 }, b: { x: 40, y: 25 } },
  }) as [string];
  const lineX = () => {
    const sh = h.editor.model.drafts[line]?.shape;
    return sh?.kind === 'line' ? sh.a.x : null;
  };
  const outlineX = () => {
    const sh = h.editor.model.drafts[outline]?.shape;
    return sh?.kind === 'polyline' ? sh.path.points[1]?.x : null;
  };
  return { h, run, blockId, outline, line, lineX, outlineX };
}

describe('zámek kresby v razítku', () => {
  it(`${T}: obrys nového razítka je zamčený`, () => {
    const s = setup();
    expect(s.h.editor.model.drafts[s.outline]?.locked).toBe(true);
  });

  it(`${T}: kóta od čáry k obrysu (obrys jako druhý bod) posune čáru, obrys stojí`, () => {
    const s = setup();
    const [dim] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: { kind: 'draft', draftId: s.line, vertex: 0 },
      b: { kind: 'draft', draftId: s.outline, vertex: 1 },
      offset: -5,
    }) as [string];
    s.run('titleBlock.setDimValue', { titleBlockId: s.blockId, dimId: dim, value: 100 });
    expect(s.lineX()).toBeCloseTo(50, 9);
    expect(s.outlineX()).toBe(150);
  });

  it(`${T}: oba konce zamčené → kóta odmítne a řekne proč`, () => {
    const s = setup();
    s.run('draft.update', { draftIds: [s.line], locked: true });
    const [dim] = s.run('titleBlock.addDim', {
      titleBlockId: s.blockId,
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'left' },
      b: { kind: 'draft', draftId: s.line, vertex: 0 },
      offset: -5,
    }) as [string];
    const r = s.h.editor.execute('titleBlock.setDimValue', {
      titleBlockId: s.blockId,
      dimId: dim,
      value: 30,
    });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.message).toMatch(/zamčen/);
    expect(s.lineX()).toBe(40);
  });

  it(`${T}: zamčenou čáru neposune ani tah (selection.move); odemčenou ano`, () => {
    const s = setup();
    s.run('draft.update', { draftIds: [s.line], locked: true });
    expect(s.h.editor.execute('selection.move', { draftIds: [s.line], vector: { x: 5, y: 0 } }).ok).toBe(
      false,
    );
    s.run('draft.update', { draftIds: [s.line], locked: false });
    s.run('selection.move', { draftIds: [s.line], vector: { x: 5, y: 0 } });
    expect(s.lineX()).toBe(45);
  });
});
