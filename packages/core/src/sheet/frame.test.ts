// Rámeček výkresu a poloha razítka (připomínka uživatele 2026-12-13): okraje zvlášť nahoře / dole / vlevo /
// vpravo, pero čáry rámečku, ořez listu zapnout / vypnout; razítko se drží pravého dolního rohu rámečku a jde
// posunout celé (titleBlock.update › offset). Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { composeSheet } from './compose.ts';
import { blockOnSheet } from './paper-align.ts';
import { sheetBlockRect } from './title-block.ts';
import { frameRect, sheetFrame } from './formats.ts';

const T = 'připomínka uživatele 2026-12-13 / rámeček výkresu';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const storeyId = h.editor.model.views[h.viewId]?.storeyId as string;
  const [sheetId] = run('sheet.place', { source: { kind: 'storey', id: storeyId } }) as [string];
  const sheet = () => h.editor.model.sheets[sheetId] as NonNullable<(typeof h.editor.model.sheets)[string]>;
  return { ...h, run, sheetId, sheet };
}

describe('rámeček výkresu a poloha razítka', () => {
  it(`${T}: výchozí okraje 20 vlevo (vazba), 10 ostatní; ořez zapnutý`, () => {
    const s = setup();
    expect(sheetFrame(s.sheet())).toMatchObject({
      top: 10,
      bottom: 10,
      left: 20,
      right: 10,
      trimMarks: true,
    });
  });

  it(`${T}: okraje zvlášť posunou rámeček i razítko v jeho rohu; jeden příkaz pro víc výkresů`, () => {
    const s = setup();
    s.run('sheet.setFrame', { sheetIds: [s.sheetId], top: 5, bottom: 7, left: 25, right: 15 });
    const f = frameRect(s.sheet().format, sheetFrame(s.sheet()));
    expect(f.x).toBe(25);
    expect(f.y).toBe(7);
    const block = sheetBlockRect(s.editor.model, s.sheet(), f);
    expect(block.x + block.w).toBe(f.x + f.w);
    expect(block.y).toBe(7);
  });

  it(`${T}: pero čáry rámečku a vypnutý ořez se projeví v kresbě listu`, () => {
    const s = setup();
    s.run('sheet.setFrame', { sheetIds: [s.sheetId], pen: 7, trimMarks: false });
    const prims = composeSheet(s.editor.model, s.sheetId)?.paper.primitives ?? [];
    const tag = (p: (typeof prims)[number]) => (p as { source?: { role?: string } }).source?.role;
    expect(prims.some((p) => tag(p) === 'trim')).toBe(false);
    const frame = prims.find((p) => tag(p) === 'frame') as { stroke?: { pen: number } } | undefined;
    expect(frame?.stroke?.pen).toBe(7);
  });

  it(`${T}: posun razítka od rohu rámečku – celé razítko (obrys, kresba, logo) na výkrese i v editoru`, () => {
    const s = setup();
    const [blockId] = s.run('titleBlock.create', { width: 150, height: 25, sheetId: s.sheetId }) as [string];
    s.run('titleBlock.update', { titleBlockId: blockId, offset: { x: -12, y: 8 } });
    const f = frameRect(s.sheet().format, sheetFrame(s.sheet()));
    const r = sheetBlockRect(s.editor.model, s.sheet(), f);
    expect([r.x + r.w, r.y]).toEqual([f.x + f.w - 12, f.y + 8]);
    const ed = blockOnSheet(s.sheet().format, { w: 150, h: 25 }, sheetFrame(s.sheet()), { x: -12, y: 8 });
    expect(ed.frame.x + ed.frame.w).toBe(150 + 12);
    expect(ed.frame.y).toBe(-8);
  });

  it(`${T}: posun razítka mimo největší list příkaz odmítne (kontrola rozdílu)`, () => {
    const s = setup();
    const [blockId] = s.run('titleBlock.create', { width: 150, height: 25 }) as [string];
    const r = s.editor.execute('titleBlock.update', { titleBlockId: blockId, offset: { x: -5000, y: 0 } });
    expect(r.ok).toBe(false);
  });
});
