// Přichytávání k rastru jen krokem rastru F9 (pokyn uživatele 2026-12-15: „Při kreslení se mi vše přichytává
// k rastru, i když není zapnutý. Chci mít přichytávání zvlášť rastr a zvlášť objekty.“); standard ručního
// kreslení 2.10. Přepínač ed2.
import { describe, expect, it, vi } from 'vitest';
import { paperSnap, screenSnap } from '../ui/sheet/paper-snap.ts';

vi.mock('../flags.ts', () => ({ flag: () => true }));

const { Session } = await import('./session.ts');
const { FKEYS } = await import('./fkeys.ts');

function plan(zoom: number) {
  const s = new Session();
  s.viewport.s = zoom;
  return s;
}

describe('standard-rucni-kresleni 2.10: rastr F7, krok rastru F9 a úchop objektů F3 jsou nezávislé', () => {
  it('standard-rucni-kresleni 2.10: zobrazený rastr (F7) bez F9 kurzor do uzlů nepřitahuje (chyba 2026-12-15)', () => {
    const s = plan(1);
    s.options.grid = 100;
    const r = s.snap({ x: 1003, y: 2997 });
    expect(r.snap?.kind).not.toBe('grid');
    expect(r.point.x).toBeCloseTo(1004, 6);
  });

  it('standard-rucni-kresleni 2.10: F9 skáče po uzlech rastru i daleko od uzlu, F3 vypnutý ho nevypne', () => {
    const s = plan(1);
    s.options.grid = 100;
    s.screen = { ...s.screen, gridSnap: true, snap: false };
    expect(s.snap({ x: 1040, y: 2960 }).point).toEqual({ x: 1000, y: 3000 });
  });

  it('standard-rucni-kresleni 2.10: F3 vypnutý nevypne ortho F8 (kontrola rozdílu)', () => {
    const s = plan(1);
    s.screen = { ...s.screen, snap: false, ortho: true };
    const r = s.snap({ x: 1000, y: 130 }, { from: { x: 0, y: 0 } });
    expect(r.point.y).toBeCloseTo(0, 6);
  });

  it('standard-rucni-kresleni 2.10: F3, F7 a F9 jsou tři různé volby ve stavové liště', () => {
    expect(FKEYS.map((d) => d.key)).toEqual(['F3', 'F7', 'F8', 'F9', 'F10', 'F11']);
    expect(FKEYS.find((d) => d.key === 'F9')?.label).toBe('Krok rastru');
  });

  it('standard-rucni-kresleni 2.10: papír bez F9 v přiblížení nejde po 0,5 mm, s F9 po 1 mm', () => {
    const s = plan(1);
    const owner = { kind: 'sheet', sheetId: 'x' } as const;
    const px = (n: number) => n / 100;
    const free = paperSnap(s.model, owner, null, px, { x: 10.23, y: 5.31 }, screenSnap(s, {}));
    expect(free.point.x).toBeCloseTo(10.23, 1);
    expect(free.point.x).not.toBe(10);
    s.screen = { ...s.screen, gridSnap: true };
    const grid = paperSnap(s.model, owner, null, px, { x: 10.23, y: 5.31 }, screenSnap(s, {}, 1));
    expect(grid.point).toEqual({ x: 10, y: 5 });
  });
});
