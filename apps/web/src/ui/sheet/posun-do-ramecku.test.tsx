// Posunout do rámečku (docs/STAV-obsah.md, zkouška novinek 2027-01-02): upozornění v okně výkresu hned po změně, po které
// kresba přesahuje rámeček nebo razítko. Klávesa R, nabídka Otočit, šipky i tah myší vedou na tentýž stav modelu.
import { buildSample, findSample, sequentialIds, sheetName } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { must } from '../../testing/tiny-dom.ts';
import { SheetInput } from './sheet-input.ts';
import { PaperViewport } from './sheet-render.ts';
import { turnDrawing } from './turn-drawing.ts';

installPanelDom();
const { OverflowNotice } = await import('./OverflowNotice.tsx');

const T = 'zkouška novinek 2027-01-02 / posun do rámečku';

function setup(name: string) {
  const s = new Session(buildSample(must(findSample('posun-do-ramecku')), sequentialIds()));
  const sheetId = must(Object.values(s.model.sheets).find((x) => sheetName(s.model, x) === name)).id;
  const sheet = () => must(s.model.sheets[sheetId]);
  const drawing = () => must(sheet().drawings[0]);
  const v = new PaperViewport();
  const none = () => undefined;
  const input = new SheetInput(s, sheetId, v, none, none);
  input.select(drawing().id);
  const notice = panel(() => <OverflowNotice s={s} sh={sheet()} />);
  const shown = () => notice.show().filter((id) => id.startsWith('overflow-'));
  const key = (k: string) =>
    input.key({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false } as KeyboardEvent);
  const drag = (to: { x: number; y: number }) => {
    const from = drawing().at;
    input.down(v.toScreen(from), 0);
    input.move(v.toScreen({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }), true, false);
    input.move(v.toScreen(to), true, false);
    input.up();
  };
  return { s, sheetId, drawing, input, notice, shown, key, drag };
}
const FULL = ['overflow-notice', 'overflow-row', 'overflow-move', 'overflow-close'];

describe(T, () => {
  it(`${T} 1, 2: po R je hned upozornění s tlačítkem, posun je jeden krok Zpět a upozornění zmizí`, () => {
    const x = setup('Řez v rohu');
    expect(x.shown()).toEqual([]);
    x.key('r');
    expect(x.shown()).toEqual(FULL);
    expect(x.notice.text('overflow-row')).toContain('Mimo rámeček výkresu zasahuje „Řez A“.');
    const turned = x.s.model;
    x.notice.click('overflow-move');
    expect(x.shown()).toEqual([]);
    expect(x.drawing().rotation).toBe(90);
    x.s.undo();
    expect(x.s.model).toBe(turned);
    expect(x.shown()).toEqual(FULL);
    x.s.undo();
    expect(x.shown()).toEqual([]);
  });

  it(`${T} 1: stejně nabídkou Otočit a šipkami o 90° vpravo; o 180° nepřesahuje, nic se neukáže`, () => {
    const x = setup('Řez v rohu');
    turnDrawing(x.s, x.sheetId, x.drawing().id, 270);
    expect(x.shown()).toEqual(FULL);
    x.s.undo();
    turnDrawing(x.s, x.sheetId, x.drawing().id, 180);
    expect(x.shown()).toEqual([]);
  });

  it(`${T} 5: tah myší pod razítko upozorní, tah uvnitř rámečku ne`, () => {
    const x = setup('Řez v rohu');
    x.drag({ x: 200, y: 180 });
    expect(x.drawing().at.x).toBeCloseTo(200, 0);
    expect(x.shown()).toEqual([]);
    x.drag({ x: 310, y: 50 });
    expect(x.shown()).toEqual(FULL);
    expect(x.notice.text('overflow-row')).toContain('Pod razítko zasahuje „Řez A“.');
  });

  it(`${T} 4: kresba větší než rámeček nemá tlačítko, ale důvod a radu`, () => {
    const x = setup('Velký řez');
    x.key('r');
    expect(x.shown()).toEqual(['overflow-notice', 'overflow-row', 'overflow-close']);
    expect(x.notice.text('overflow-row')).toContain('zmenši měřítko, otoč ji nebo zvol větší papír');
  });

  it(`${T} 3: křížkem nechám kresbu, kde je; upozornění se vrátí, až se zase změní`, () => {
    const x = setup('Řez v rohu');
    x.key('r');
    const { at } = x.drawing();
    expect(x.shown()).toEqual(FULL);
    x.notice.click('overflow-close');
    expect(x.shown()).toEqual([]);
    expect(x.drawing().at).toEqual(at);
    x.key('ArrowUp');
    expect(x.shown()).toEqual(FULL);
    // Zavřít, vrátit a znovu otočit na totéž místo: nové otočení se ohlásí zase.
    x.notice.click('overflow-close');
    x.s.undo();
    x.s.undo();
    expect(x.shown()).toEqual([]);
    x.key('r');
    x.key('ArrowUp');
    expect(x.shown()).toEqual(FULL);
  });
});
