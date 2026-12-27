// Klik na nohu, lub, sloup, vlastní podnož a lištu v editoru nábytku (připomínka uživatele 2026-12-26: „v editoru
// nábytku na nohy nejde kliknout“): výběr drží, zvýrazní se, otevře Nastavit a Delete díl smaže.
import { viewMap, type Cabinet } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { boardAt3d } from '../ui/cabinet-editor/editor-3d-pick.ts';
import { remove } from '../ui/cabinet-editor/editor-actions.ts';
import { boardRing } from '../ui/cabinet-editor/editor-drawing.ts';
import { pickBoard, pickedBoardsOf, prunePicks } from './cabinet-board.ts';
import { editorPick } from './cabinet-editor-pick.ts';
import { menuOf, pickKindOf } from './cabinet-menu.ts';
import { Session } from './session.ts';

const P = 'nohy stolu 1';
type View = 'front' | 'section' | 'plan';

function table(more: object = {}) {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0]!;
  const size = { width: 1600, depth: 800, height: 750, ...more };
  const r = s.run('cabinet.createTable', { storeyId, point: { x: 0, y: 0 }, ...size });
  const id = r.ok ? r.created[0]! : '';
  const c = () => s.model.cabinets[id] as Cabinet;
  const click = (view: View, x: number, y: number) => {
    editorPick(s, id, view, viewMap(s.model, c(), view).to({ x, y }), false, 2);
    prunePicks(s.model, c());
    return pickedBoardsOf(id)[0] ?? null;
  };
  const pickOf = (gen: string) => `prof:${c().profileParts!.find((p) => p.gen === gen)!.id}`;
  return { s, id, c, click, pickOf };
}

describe(P, () => {
  it.each([
    ['front', 70, 300, 'table:leg:fl', 'noha'],
    ['section', 70, 300, 'table:leg:fl', 'noha'],
    ['plan', 70, 70, 'table:leg:fl', 'noha'],
    ['front', 800, 700, 'table:rail:front', 'lub'],
    ['plan', 800, 70, 'table:rail:front', 'lub'],
  ] as const)(`${P}: klik v pohledu %s (%i, %i) vybere %s a otevře Nastavit`, (view, x, y, gen, kind) => {
    const t = table();
    expect(t.click(view, x, y)).toBe(t.pickOf(gen));
    expect(pickKindOf(t.c())).toBe(kind);
    expect(menuOf(t.c()).tab).toBe('nastavit');
    // Pravá noha je v řezu uprostřed za zády.
    for (const v of ['front', 'plan'] as const)
      expect(boardRing(t.s.model, t.id, v, t.pickOf(gen))?.length).toBeGreaterThanOrEqual(4);
  });

  it(`${P}: druhý klik na nohu v půdorysu vybere desku nad ní`, () => {
    const t = table();
    t.click('plan', 70, 70);
    t.click('plan', 70, 70);
    expect(pickKindOf(t.c())).toBe('deskaS');
  });

  it(`${P}: sloup, patka a vlastní podnož otevřou Podnož`, () => {
    const col = table({ base: 'pedestal' });
    expect(col.click('front', 800, 400)).toBe(col.pickOf('table:column'));
    expect(pickKindOf(col.c())).toBe('podnozS');
    const x = table({ basePart: { template: 'x-frame' } });
    expect(x.click('front', 90, 300)).toBe('base:1');
    expect([pickKindOf(x.c()), menuOf(x.c()).tab]).toEqual(['podnozS', 'nastavit']);
    x.s.run('cabinet.setTable', { cabinetId: x.id, base: 'legs' });
    prunePicks(x.s.model, x.c());
    expect(pickedBoardsOf(x.id)).toEqual([]);
  });

  it(`${P}: Delete vybranou nohu smaže jedním krokem Zpět, vlastní podnož nechá`, () => {
    const t = table({ base: 'legs' });
    pickBoard(t.s, t.id, t.pickOf('table:leg:br'));
    pickBoard(t.s, t.id, t.pickOf('table:leg:bl'), true);
    remove(t.s, t.c());
    expect(t.c().profileParts).toHaveLength(2);
    expect(pickedBoardsOf(t.id)).toEqual([]);
    t.s.undo();
    expect(t.c().profileParts).toHaveLength(4);
    const x = table({ basePart: { template: 'x-frame' } });
    pickBoard(x.s, x.id, 'base:1');
    remove(x.s, x.c());
    expect(x.c().table?.base).toBe('custom');
  });

  it(`${P}: ve 3D klik na těleso vybere celou nohu, desku pod kurzorem dřív jen když je blíž`, () => {
    const t = table();
    const leg = t.pickOf('table:leg:fl');
    const view = (...hits: string[]) => ({ pickAll: () => hits }) as never;
    expect(boardAt3d(view(`${leg}:0`, 'd1'), t.c(), 0, 0)).toBe(leg);
    expect(boardAt3d(view('cizí', 'base:1'), t.c(), 0, 0)).toBe('base:1');
    expect(boardAt3d(view('cizí'), t.c(), 0, 0)).toBeNull();
  });
});
