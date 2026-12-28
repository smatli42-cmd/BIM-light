// Revize rozhraní 2026-12-24 (docs/revize/2026-12-24-rozhrani.md): klávesy a kroky Zpět.
import { allWalls, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Controller } from '../interaction/controller.ts';
import { fieldKeepsKey } from '../keys/field.ts';
import { at } from '../testing/house-session.ts';
import { openUndoScope } from './history.ts';
import { Session } from './session.ts';
import { switchSet } from './sets.ts';
import { materialUses } from '../ui/surface-picture/material-stack.ts';
import { keepWindowType } from '../ui/type-editor/window-types/type-actions.ts';
import { windowUi } from './window-state.ts';
import { stairDefaults } from './stair-defaults.ts';
import { activate, setLayout } from './windows.ts';

const key = (k: string) => ({ key: k, ctrl: false, shift: false, alt: false });
function start(tool: Parameters<Session['setTool']>[0]) {
  const s = new Session();
  const c = new Controller(s);
  s.setTool(tool);
  const click = (x: number, y: number) => (c.move(at(x, y)), c.down(at(x, y)), c.up(at(x, y)));
  return { s, c, click };
}
const secondStorey = (s: Session): Id => {
  const r = s.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  if (!r.ok) throw new Error(r.error.message);
  const st = Object.values(s.model.storeys).find((x) => x.id !== s.storeyId)!;
  return Object.values(s.model.views).find((v) => v.storeyId === st.id)!.id;
};

describe('revize rozhraní 2026-12-24: klávesy', () => {
  it('pravidla-interakce / Zpět: z rozbalovacího výběru jde Ctrl+Z i Ctrl+Y do programu (RR-1)', () => {
    const k = (kk: string, ctrlKey: boolean) =>
      fieldKeepsKey({ target: { tagName: 'SELECT', type: 'select-one' }, key: kk, ctrlKey, metaKey: false });
    expect([k('z', true), k('y', true), k('w', false)]).toEqual([false, false, true]);
  });

  it('standard-rucni-kresleni 2.12: Backspace při psaní délky ramene maže číslici, ne rameno (RR-2)', () => {
    const { s, c, click } = start('stair');
    stairDefaults(s).method = 'line';
    click(100, 700);
    c.move(at(100, 500));
    for (const d of '12') c.key(key(d));
    c.key(key('Backspace'));
    expect(s.typed.len).toBe('1');
    expect(s.tool.tracker()).not.toBeNull();
    c.key(key('Backspace'));
    c.key(key('Backspace'));
    expect(s.tool.tracker()).toBeNull();
  });

  it('standard-rucni-kresleni 2.4: schodiště z předvolby vezme napsaný úhel a ukáže ho (RR-3)', () => {
    const { s, c, click } = start('stair');
    stairDefaults(s).method = 'preset';
    click(100, 700);
    c.move(at(300, 690));
    for (const d of '30') c.key(key(d));
    expect(s.typed.ang).toBe('30');
    expect(s.tool.tracker()?.[0]?.value).toContain('30');
  });
});

describe('revize rozhraní 2026-12-24: přepnutí podlaží', () => {
  it('základ 25: rozkreslená stěna se nedokreslí na jiném podlaží (RR-5)', () => {
    const { s, click } = start('wall');
    const view2 = secondStorey(s);
    click(100, 400);
    click(400, 400);
    s.setView(view2);
    click(400, 100);
    expect(allWalls(s.model)).toHaveLength(1);
    expect(s.tool.id).toBe('wall');
    click(600, 100);
    expect(allWalls(s.model)).toHaveLength(2);
    expect(Object.values(s.model.relations).filter((r) => r.kind === 'wall-connection')).toEqual([]);
  });

  it('základ 25: totéž při kliku do vedlejšího okna s jiným podlažím (RR-5)', () => {
    const { s, click } = start('wall');
    const view2 = secondStorey(s);
    setLayout(s, 2);
    s.windows[1]!.viewId = view2;
    click(100, 400);
    activate(s, 1);
    click(400, 100);
    expect(allWalls(s.model)).toHaveLength(0);
  });
});

describe('revize rozhraní 2026-12-24: jeden krok Zpět', () => {
  it('základ 6: přepnutí sady s dvěma okny není krok Zpět, v otevřeném okně nastavení je jeden (RR-6, 04-4)', () => {
    const { s } = start('select');
    const view2 = secondStorey(s);
    setLayout(s, 2);
    s.windows[1]!.viewId = view2;
    const styles = () => s.windows.map((w) => s.model.views[w.viewId]!.styleId);
    const own = s.view.styleId;
    const other = Object.keys(s.model.display.styles).find((id) => id !== own)!;
    s.run('storey.update', { storeyId: s.storeyId, name: 'Zkouška' });
    switchSet(s, other);
    s.undo();
    expect(s.model.storeys[s.storeyId]!.name).not.toBe('Zkouška');
    expect(styles()).toEqual([other, other]);
    openUndoScope(s, 'zkouska', () => true);
    const before = s.model;
    switchSet(s, own);
    expect(styles()).toEqual([own, own]);
    s.undo();
    expect(s.model).toBe(before);
  });

  it('základ 6: odemčení dvou kót z hlášky je jeden krok Zpět (RR-7)', () => {
    const { s } = start('select');
    const add = (name: string, params: unknown): Id => {
      const r = s.run(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return r.created[0] as Id;
    };
    const ids = [0, 2000].map((y) => {
      const path = { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } };
      const wallId = add('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
      const ref = { wallId, face: 'ref' };
      const id = add('dimension.create', { kind: 'length', ref, viewId: s.viewId });
      s.run('dimension.setLocked', { dimensionId: id, locked: true });
      return id;
    });
    const before = s.model;
    (s as unknown as { unlock(x: readonly Id[]): void }).unlock(ids);
    expect(ids.map((id) => !!s.model.dimensions[id]!.locked)).toEqual([false, false]);
    s.undo();
    expect(s.model).toBe(before);
  });
});

describe('revize rozhraní 2026-12-24: okna, typy, materiály', () => {
  it('základ 6: po Zpět vloží nástroj Okno dál zvolenou šablonu, i když typ zmizel s oknem (RR-60)', () => {
    const { s, click } = start('door');
    windowUi(s).choice.door = { template: 'dvere-2k' };
    s.run('wall.create', {
      storeyId: s.storeyId,
      typeId: Object.keys(s.model.wallTypes)[0],
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 8000, y: 0 } },
    });
    const p = s.viewport.toScreen({ x: 3000, y: 0 });
    click(p.x, p.y);
    const size = Object.values(s.model.openings).map((o) => o.width);
    expect(size).toHaveLength(1);
    s.undo();
    expect(Object.values(s.model.openings)).toHaveLength(0);
    click(p.x, p.y);
    expect(Object.values(s.model.openings).map((o) => o.width)).toEqual(size);
  });

  it('základ 6: Znovu otevře v Editoru typů i jediný vrácený typ okna a povrchu (RR-58)', () => {
    const s = new Session();
    s.typeEditor = 'windows';
    const r = s.run('windowType.create', { template: 'okno-1k' });
    const id = r.ok ? r.created[0]! : '';
    s.undo();
    s.typeEditor = id;
    keepWindowType(s);
    expect(s.typeEditor).not.toBe(id);
    s.redo();
    keepWindowType(s);
    expect(s.typeEditor).toBe(id);
  });

  it('základ 21: použití materiálu v typu základu se ukáže, ale neotevírá záložku stěn (RR-54)', () => {
    const s = new Session();
    const r = s.run('footingType.create', { from: 'strip-400', name: 'Pas' });
    if (!r.ok) throw new Error(r.error.message);
    const type = s.model.footingTypes[r.created[0]!]!;
    const use = materialUses(s.model, type.parts[0]!.materialId).find((u) => u.id === type.id);
    expect(use).toMatchObject({ kind: 'základ', opens: false });
  });
});
