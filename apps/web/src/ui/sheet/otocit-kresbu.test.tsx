// Připomínka uživatele 2027-01-01: „pokud mám pohled na výkresu, tak se nedá otočit“. Kresbu na listu otočí R,
// nabídka Otočit ▾ i šipky v info boxu; vždy jedním příkazem sheet.rotateDrawing.
import { drawingRect } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { showPlanTab } from '../../session/tabs.ts';
import { contents } from '../../testing/contents.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { must } from '../../testing/tiny-dom.ts';
import { SheetInput } from './sheet-input.ts';
import { PaperViewport } from './sheet-render.ts';
import { noteDrawing } from './sheet-ui.ts';

installPanelDom();
// Řádek příkazů si měří šířku; malý DOM styly nemá.
Object.assign(globalThis, { getComputedStyle: () => ({}) });
const { CommandRow } = await import('../layout/CommandRow.tsx');
const { DrawingRows } = await import('./SheetProps.tsx');

const T = 'připomínka 2027-01-01 otočit na výkrese';

function setup() {
  const s = new Session();
  const placed = s.run('sheet.place', { source: { kind: 'storey', id: s.storeyId } });
  const sheetId = must(placed.ok ? placed.created[0] : null);
  showPlanTab(s, 0, { kind: 'sheet', id: sheetId });
  const drawing = () => must(s.model.sheets[sheetId]?.drawings[0]);
  const input = new SheetInput(
    s,
    sheetId,
    new PaperViewport(),
    (id) => noteDrawing(s, sheetId, id),
    () => undefined,
  );
  const key = (k: string, shiftKey = false) =>
    input.key({ key: k, shiftKey, ctrlKey: false, metaKey: false, altKey: false } as KeyboardEvent);
  const rows = () => {
    const sh = must(s.model.sheets[sheetId]);
    return contents(panel(() => <DrawingRows s={s} sh={sh} d={drawing()} />));
  };
  const bar = () => contents(panel(() => <CommandRow s={s} />));
  const lastToast = () => s.toasts.at(-1)?.text;
  return { s, sheetId, drawing, input, key, rows, bar, lastToast };
}

const center = (x: ReturnType<typeof setup>) => {
  const r = drawingRect(x.s.model, x.drawing());
  return [r.x + r.w / 2, r.y + r.h / 2];
};

describe(T, () => {
  it(`${T}: R otočí vybranou kresbu o 90° proti směru hodin, dál 180, 270, 0; každé je jeden krok Zpět`, () => {
    const x = setup();
    x.input.select(x.drawing().id);
    const at = center(x);
    for (const want of [90, 180, 270, undefined]) {
      expect(x.key('r')).toBe(true);
      expect(x.drawing().rotation).toBe(want);
      expect(center(x)[0]).toBeCloseTo(must(at[0]), 6);
      expect(center(x)[1]).toBeCloseTo(must(at[1]), 6);
    }
    x.s.undo();
    expect(x.drawing().rotation).toBe(270);
  });

  it(`${T}: Shift+R patří Zábradlí, na výkrese kresbu neotočí`, () => {
    const x = setup();
    x.input.select(x.drawing().id);
    expect(x.key('R', true)).toBe(false);
    expect(x.drawing().rotation).toBeUndefined();
  });

  it(`${T}: bez vybrané kresby a u výkazu řekne proč`, () => {
    const x = setup();
    expect(x.key('r')).toBe(true);
    expect(x.lastToast()).toContain('klikni na kresbu');
    const made = x.s.run('schedule.create', { source: 'sheets', name: 'Seznam' });
    const id = must(made.ok ? made.created[0] : null);
    x.s.run('sheet.place', { sheetId: x.sheetId, source: { kind: 'schedule', id } });
    const list = must(x.s.model.sheets[x.sheetId]?.drawings[1]);
    x.input.select(list.id);
    const before = x.s.model;
    x.key('r');
    expect(x.lastToast()).toContain('neotáč');
    expect(x.s.model).toBe(before);
  });

  it(`${T}: nabídka Otočit ▾ má na výkrese doleva, doprava a o 180°; Otočit podle úsečky zůstává`, () => {
    const x = setup();
    x.input.select(x.drawing().id);
    const bar = x.bar();
    bar.click('cmd-rotate');
    const shown = bar.show();
    for (const id of ['turn-left', 'turn-right', 'turn-half', 'draftRotate'])
      expect(shown).toContain(`cmd-item-${id}`);
    expect(shown).toContain('cmd-item-house-turn');
    expect(shown).not.toContain('cmd-item-rotate');
    bar.click('cmd-item-turn-right');
    expect(x.drawing().rotation).toBe(270);
    bar.click('cmd-rotate');
    bar.click('cmd-item-turn-half');
    expect(x.drawing().rotation).toBe(90);
  });

  it(`${T}: v modelu je nabídka Otočit jako dřív`, () => {
    const x = setup();
    showPlanTab(x.s, 0, { kind: 'plan', id: must(Object.keys(x.s.model.views)[0]) });
    const bar = x.bar();
    bar.click('cmd-rotate');
    const shown = bar.show();
    expect(shown).toContain('cmd-item-rotate');
    expect(shown).not.toContain('cmd-item-turn-left');
  });

  it(`${T}: šipky vedle pole Otočení v info boxu`, () => {
    const x = setup();
    const press = (id: string) => {
      const rows = x.rows();
      rows.show();
      rows.click(id);
    };
    press('sheet-drawing-turn-left');
    expect(x.drawing().rotation).toBe(90);
    press('sheet-drawing-turn-right');
    press('sheet-drawing-turn-right');
    expect(x.drawing().rotation).toBe(270);
    expect(x.rows().show()).toContain('sheet-drawing-turn');
  });
});
