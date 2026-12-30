// Rozlišení „pohnul se jen kurzor“ × „změnil se stav“ (revize 58-1): když pohyb myši změní cokoli ze stavu
// sezení, musí se oznámit „stav“ (panely a ostatní okna se překreslí). Opačná chyba = zastaralé okno.
import { allWalls } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { ChangeKind } from '../session/notify.ts';
import type { Session } from '../session/session.ts';
import { at, attachPlan, houseSession } from '../testing/house-session.ts';
import { cursorOnly } from './cursor-only.ts';

const SLOW = { timeout: 60_000 };
// Stěna bez elektro prvků: smazání stěny se zásuvkou přidá hlášku (revize 39-1) = druhé oznámení „stav“.
const wallOf = (s: Session) => {
  const hosts = new Set(
    Object.values(s.model.electroElements).map((e) => (e.host.kind === 'wall' ? e.host.wallId : '')),
  );
  return allWalls(s.model).find((w) => w.storeyId === s.storeyId && !hosts.has(w.id))!.id;
};
/** Druhy oznámení, které přišly během `fn`. */
function kinds(s: Session, fn: () => void): ChangeKind[] {
  const seen: ChangeKind[] = [];
  const off = s.subscribe((k) => seen.push(k));
  fn();
  off();
  return seen;
}

describe('revize 58-1: pohyb kurzoru × změna stavu', SLOW, () => {
  it('revize 58-1 / c: pohyb myši, posun a zoom oznámí jen „kurzor“', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const seen = kinds(s, () => {
      for (let i = 0; i < 5; i++) plan.controller.move(at(100 + i * 30, 200 + i * 20));
      plan.controller.down({ ...at(300, 300), button: 1 });
      plan.controller.move(at(320, 310));
      plan.controller.up({ ...at(320, 310), button: 1 });
      plan.controller.wheel(400, 400, { deltaY: -120 });
    });
    expect(seen).toHaveLength(7);
    expect(new Set(seen)).toEqual(new Set(['cursor']));
  });

  it('revize 58-1 / b: klik, klávesa, výběr, nástroj a příkaz oznámí „stav“', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const wall = wallOf(s);
    expect(kinds(s, () => plan.controller.down(at(5, 5)))).toContain('state');
    expect(kinds(s, () => plan.controller.up(at(5, 5)))).toContain('state');
    expect(
      kinds(s, () => plan.controller.key({ key: 'Escape', shift: false, ctrl: false, alt: false })),
    ).toContain('state');
    expect(kinds(s, () => s.setTool('wall'))).toEqual(['state']);
    expect(kinds(s, () => s.setView(Object.keys(s.model.views).find((id) => id !== s.viewId)!))).toEqual([
      'state',
    ]);
    expect(kinds(s, () => s.run('selection.delete', { wallIds: [wall] }))).toEqual(['state']);
    expect(kinds(s, () => s.editor.undo())).toEqual(['state']);
    expect(kinds(s, () => s.editor.redo())).toEqual(['state']);
    expect(kinds(s, () => plan.controller.leave())).toEqual(['state']);
  });

  it('revize 58-1 / a: pohyb myši, při kterém nástroj změní stav sezení, oznámí „stav“', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const wall = wallOf(s);
    const changes: [string, () => void][] = [
      ['výběr (nový seznam)', () => s.selection.only('wallIds', [wall])],
      ['výběr (přidání do seznamu)', () => s.selection.toggle('wallIds', wall)],
      ['paleta', () => (s.pet = null)],
      ['nabídka', () => (s.menu = { at: { x: 1, y: 1 }, title: 'x', items: [] })],
      ['hláška', () => s.toast('x')],
      ['psané číslo', () => (s.typed = { ...s.typed, len: '12' })],
      ['volby', () => (s.options = { ...s.options, copy: !s.options.copy })],
      ['zobrazení okna', () => (s.screen = { ...s.screen, snap: !s.screen.snap })],
      ['pohled okna', () => (s.viewId = Object.keys(s.model.views).find((id) => id !== s.viewId)!)],
      ['model', () => s.run('selection.delete', { wallIds: [wall] })],
      ['oznámení uvnitř', () => s.changed()],
    ];
    s.pet = { at: { x: 0, y: 0 }, items: [] } as unknown as Session['pet'];
    for (const [name, change] of changes) {
      s.tool.move = change;
      const seen = kinds(s, () => plan.controller.move(at(200, 200)));
      expect(seen[seen.length - 1], name).toBe('state');
    }
    // Samotný kurzor a vnitřek nástroje stav nemění.
    s.tool.move = () => undefined;
    expect(kinds(s, () => plan.controller.move(at(210, 200)))).toEqual(['cursor']);
    expect(cursorOnly(s, () => (s.cursor = { ...s.cursor, inside: false }))).toBe(true);
  });
});
