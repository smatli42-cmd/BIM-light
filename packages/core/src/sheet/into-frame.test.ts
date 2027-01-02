// Posunout do rámečku (docs/STAV-obsah.md, zkouška novinek 2027-01-02): kresba mimo rámeček nebo pod razítkem se na
// pokyn posune nejkratší cestou dovnitř, sama nikdy.
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { composeSheet } from './compose.ts';
import { intoFrame } from './into-frame.ts';
import { overlaps } from './layout.ts';
import { sheetOverflow } from './overflow.ts';
import { sheetName } from './fields.ts';
import { sheetBlockRect } from './title-block.ts';

const T = 'zkouška novinek 2027-01-02 / posun do rámečku';

function setup(name: string) {
  const { editor, run } = sceneEditor('posun-do-ramecku');
  const m = () => editor.model;
  const sheetId = Object.values(m().sheets).find((s) => sheetName(m(), s) === name)?.id ?? '';
  const sheet = () => m().sheets[sheetId]!;
  const placed = (i = 0) => composeSheet(m(), sheetId)!.drawings[i]!;
  const ids = (i = 0) => ({ sheetId, drawingId: sheet().drawings[i]!.id });
  const turn = (rotation = 90) => run('sheet.rotateDrawing', { ...ids(), rotation });
  const move = (at: Vec2, i = 0) => run('sheet.moveDrawing', { ...ids(i), at });
  const fit = () => editor.execute('sheet.moveIntoFrame', ids());
  const over = () => sheetOverflow(m(), sheetId).map((o) => o.over);
  const block = () => sheetBlockRect(m(), sheet(), composeSheet(m(), sheetId)!.frame);
  const why = () => {
    const to = intoFrame(m(), sheetId, ids().drawingId);
    return to && 'why' in to ? to.why : null;
  };
  return { editor, run, m, sheetId, sheet, placed, ids, turn, move, fit, over, block, why };
}
const center = ({ rect: r }: { rect: { x: number; y: number; w: number; h: number } }) => [
  r.x + r.w / 2,
  r.y + r.h / 2,
];

describe(T, () => {
  it(`${T} 1, 3: řez v rohu A3 po otočení přesáhne, střed drží a sám se neposune`, () => {
    const x = setup('Řez v rohu');
    expect(x.over()).toEqual([]);
    const was = center(x.placed());
    for (const r of [90, 270]) {
      x.turn(r);
      expect(x.over()).toEqual(['frame']);
      expect(center(x.placed())[0]).toBeCloseTo(was[0]!, 6);
      expect(center(x.placed())[1]).toBeCloseTo(was[1]!, 6);
    }
  });

  it(`${T} 2: posun jde nejkratší cestou (jen dolů k hraně rámečku), je to jeden krok Zpět`, () => {
    const x = setup('Řez v rohu');
    x.turn();
    const before = x.m();
    const { at } = x.placed().drawing;
    expect(x.fit()).toMatchObject({ ok: true });
    const { rect, drawing } = x.placed();
    expect(x.over()).toEqual([]);
    expect(drawing.at.x).toBeCloseTo(at.x, 6);
    expect(rect.y + rect.h).toBeCloseTo(287, 6);
    expect(drawing.rotation).toBe(90);
    x.editor.undo();
    expect(x.m()).toBe(before);
  });

  it(`${T} 2: kresba pod razítkem vyjede nejbližší stranou, titulek s ní`, () => {
    const x = setup('Řez v rohu');
    for (const [at, side] of [
      [{ x: 310, y: 80 }, 'y'],
      [{ x: 150, y: 38 }, 'x'],
    ] as const) {
      x.move(at);
      expect(x.over()).toEqual(['block']);
      x.fit();
      const { rect, title, drawing } = x.placed();
      expect(x.over()).toEqual([]);
      expect(drawing.at[side === 'x' ? 'y' : 'x']).toBeCloseTo(at[side === 'x' ? 'y' : 'x'], 6);
      for (const r of [rect, title!.rect]) expect(overlaps(r, x.block(), -0.01)).toBe(false);
    }
  });

  it(`${T} 2: posun z kteréhokoli místa za okrajem skončí uvnitř a kratší posun není`, () => {
    const x = setup('Řez v rohu');
    for (const at of [
      { x: -50, y: 150 },
      { x: 450, y: 320 },
      { x: 400, y: -20 },
      { x: 215, y: 20 },
    ]) {
      x.move(at);
      x.fit();
      expect(x.over()).toEqual([]);
      const to = x.placed().drawing.at;
      const gone = Math.hypot(to.x - at.x, to.y - at.y);
      // O 2 mm kratší posun žádným směrem nestačí (1 mm přesahu se nehlásí).
      for (let a = 0; a < 360; a += 5) {
        const [dx, dy] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
        x.move({ x: at.x + dx * (gone - 2), y: at.y + dy * (gone - 2) });
        expect(x.over()).not.toEqual([]);
      }
    }
  });

  it(`${T} 4: otočená kresba vyšší než rámeček se neposune, program řekne proč a co s tím`, () => {
    const x = setup('Velký řez');
    expect(x.over()).toEqual([]);
    x.turn();
    const before = x.m();
    const r = x.fit();
    expect(r.ok).toBe(false);
    expect(x.m()).toBe(before);
    expect(x.why()).toMatch(
      /^Kresba „Řez B“ i s titulkem \(\d+ × \d+ mm\) je větší než rámeček výkresu \(390 × 277 mm\): zmenši měřítko, otoč ji nebo zvol větší papír\.$/,
    );
    expect(!r.ok && r.error.message).toBe(x.why());
    // Rada platí: větší papír i otočení zpět pomůže.
    x.run('sheet.update', { sheetId: x.sheetId, format: { key: 'A1', landscape: true } });
    expect(x.why()).toBeNull();
  });

  it(`${T} 4: kresba větší i po otočení otočení neradí; vedle razítka se nevejde = jiné vysvětlení`, () => {
    const x = setup('Velký řez');
    const scale = (n: number) =>
      x.run('section.update', { sectionId: x.placed().drawing.source.id, scale: n });
    scale(20);
    expect(x.why()).toContain('zmenši měřítko nebo zvol větší papír.');
    // Otočená by se do rámečku vešla, ale ne nad razítko ani vedle něj → otočení neradí.
    x.run('sheet.update', { sheetId: x.sheetId, titleBlockId: 'cz-studie' });
    scale(71);
    x.run('sheet.update', {
      sheetId: x.sheetId,
      format: { key: 'custom', landscape: true, width: 250, height: 310 },
    });
    expect(x.why()).toContain('mm): zmenši měřítko nebo zvol větší papír.');
    x.run('sheet.update', { sheetId: x.sheetId, titleBlockId: 'cz' });
    scale(50);
    // Na nízkém listu na kresbu nad razítkem nezbývá místo.
    const low = { key: 'custom', landscape: true, width: 420, height: 120 };
    x.run('sheet.update', { sheetId: x.sheetId, format: low });
    x.move({ x: 215, y: 60 });
    expect(x.why()).toMatch(/se do rámečku vedle razítka nevejde/);
  });

  it(`${T} 5: kresba uvnitř, oříznutá ani bez titulku se nehlásí a příkaz ji nechá na místě`, () => {
    const x = setup('Řez v rohu');
    x.turn();
    const { min, max } = { min: { x: 5000, y: -500 }, max: { x: 9000, y: 3500 } };
    x.run('sheet.cropDrawing', { ...x.ids(), crop: { min, max } });
    x.move({ x: 215, y: 200 });
    expect(x.over()).toEqual([]);
    const before = x.m();
    expect(x.fit()).toMatchObject({ ok: true });
    expect(x.placed().drawing.at).toEqual({ x: 215, y: 200 });
    expect(x.m()).toBe(before);
    x.run('sheet.cropDrawing', { ...x.ids(), crop: null });
    x.fit();
    expect(x.over()).toEqual([]);
  });

  it(`${T} 5: přesahuje jen titulek → posune se o titulek; skrytý titulek nepřesahuje`, () => {
    const x = setup('Řez v rohu');
    const { h } = x.placed().rect;
    x.move({ x: 125, y: 10 + h / 2 + 2 });
    expect(x.over()).toEqual(['frame']);
    x.fit();
    expect(x.placed().title!.rect.y).toBeCloseTo(10, 6);
    x.editor.undo();
    x.run('sheet.setDrawingTitle', { ...x.ids(), showTitle: false });
    expect(x.over()).toEqual([]);
  });

  it(`${T} 5: platí i po změně měřítka a papíru`, () => {
    const x = setup('Řez v rohu');
    x.run('section.update', { sectionId: x.placed().drawing.source.id, scale: 75 });
    x.fit();
    expect(x.over()).toEqual([]);
    x.move({ x: 270, y: 200 });
    expect(x.over()).toEqual([]);
    x.run('sheet.update', { sheetId: x.sheetId, format: { key: 'A3', landscape: false } });
    expect(x.over()).toEqual(['frame']);
    x.fit();
    expect(x.over()).toEqual([]);
  });

  it(`${T} 6: posun se vyhne půdorysu na témže listu`, () => {
    const x = setup('Řez a půdorys');
    x.turn();
    const straight = { ...x.placed().rect, y: 410 - x.placed().rect.h };
    expect(overlaps(straight, x.placed(1).rect, 0)).toBe(true);
    const r = x.fit();
    expect(r.ok && (r.notes ?? [])).toEqual([]);
    expect(x.over()).toEqual([]);
    for (const a of [x.placed().rect, x.placed().title!.rect])
      for (const b of [x.placed(1).rect, x.placed(1).title!.rect]) expect(overlaps(a, b, -0.01)).toBe(false);
  });

  it(`${T} 6: bez volného místa kresbu posune a řekne, co zakrývá`, () => {
    const x = setup('Řez v rohu');
    const plan = Object.values(x.m().views)[0]!;
    x.run('sheet.place', { sheetId: x.sheetId, source: { kind: 'storey', id: plan.storeyId }, at: { x: 130, y: 120 } }); // prettier-ignore
    x.run('view.setScale', { viewId: x.sheet().drawings[1]!.source.id, scale: 50 });
    x.move({ x: 215, y: 150 }, 1);
    x.turn();
    const r = x.fit();
    expect(r.ok && r.notes?.[0]).toMatch(/^Na výkrese není volné místo, posunutá kresba zakrývá „.+“\.$/);
    expect(x.over()).toEqual([]);
  });
});
