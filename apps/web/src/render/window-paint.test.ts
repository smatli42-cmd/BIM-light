// Správnost překreslování oken (revize 58-1, 64-1): okno se vykreslí vždy, když se změnilo něco, co do něj
// vstupuje, a jinak ne. Plátna bez prohlížeče se překreslují stejnými funkcemi jako v aplikaci.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allWalls } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { Session } from '../session/session.ts';
import { activate, setLayout, setWindowView } from '../session/windows.ts';
import { at, attachPlan, attachSection, houseSection, houseSession } from '../testing/house-session.ts';

const SLOW = { timeout: 60_000 };
type Canvas = { ctx: { calls: Record<string, number> } };
const calls = (c: Canvas) => Object.values(c.ctx.calls).reduce((a, b) => a + b, 0);
const wallOf = (s: Session) => allWalls(s.model).find((w) => w.storeyId === s.storeyId)!.id;

/** Dvě okna půdorysu (0 aktivní, 1 neaktivní) a okno řezu. */
function setup() {
  const s = houseSession();
  setLayout(s, 2);
  const active = attachPlan(s, 0);
  const passive = attachPlan(s, 1);
  const sec = attachSection(s, houseSection(s.model), 2);
  /** Vykreslilo se okno během `fn`? */
  const painted = (c: Canvas, fn: () => void) => {
    const before = calls(c);
    fn();
    return calls(c) > before;
  };
  return { s, active, passive, sec, painted };
}

describe('revize 58-1: okna se překreslí, když se jich změna týká', SLOW, () => {
  it('revize 58-1 / a: po příkazu, Zpět a Znovu se vykreslí neaktivní okno i okno řezu', () => {
    const { s, passive, sec, painted } = setup();
    const wall = wallOf(s);
    for (const step of [
      () => s.run('selection.delete', { wallIds: [wall] }),
      () => s.editor.undo(),
      () => s.editor.redo(),
    ]) {
      const p = calls(passive);
      expect(painted(sec, step)).toBe(true);
      expect(calls(passive)).toBeGreaterThan(p);
    }
  });

  it('revize 58-1 / b: pohled, podklad, tloušťky čar a volby okna překreslí neaktivní okno hned', () => {
    const { s, passive, painted } = setup();
    const other = Object.values(s.model.views).find((v) => v.storeyId !== s.storeyId)!.id;
    expect(painted(passive, () => setWindowView(s, 1, other))).toBe(true);
    const paper = () => {
      s.paper = s.paper === 'light' ? 'dark' : 'light';
      s.changed();
    };
    expect(painted(passive, paper)).toBe(true);
    const screen = (patch: Partial<Session['screen']>) => {
      s.screen = { ...s.screen, ...patch };
      s.changed();
    };
    expect(painted(passive, () => screen({ trueWeight: !s.screen.trueWeight }))).toBe(true);
    expect(
      painted(passive, () =>
        s.run('display.setItems', {
          viewId: other,
          items: { 'wall.composition': { options: { scope: 'core' } } },
        }),
      ),
    ).toBe(true);
    expect(painted(passive, () => s.run('view.setScale', { viewId: other, scale: 20 }))).toBe(true);
    // Vynucené vykreslení (změna velikosti plátna, načtené písmo) kreslí vždy.
    expect(painted(passive, () => passive.paint())).toBe(false);
    expect(painted(passive, () => passive.paint(true))).toBe(true);
  });

  it('revize 58-1 / b: výběr a nástroj překreslí okno řezu; neaktivního půdorysu se netýkají', () => {
    const { s, passive, sec, painted } = setup();
    const wall = wallOf(s);
    const select = () => {
      s.selection.only('wallIds', [wall]);
      s.changed();
    };
    const p = calls(passive);
    expect(painted(sec, select)).toBe(true);
    expect(painted(sec, () => s.setTool('wall'))).toBe(true);
    expect(calls(passive)).toBe(p);
  });

  it('fronta K3-1: oznámení „stav“ bez změny pro řez neaktivní okno řezu nepřekreslí; aktivní okno ano', () => {
    const { s, sec, painted } = setup();
    // Napoprvé se podpis založí, pak už se nic nemění.
    s.changed();
    expect(painted(sec, () => s.changed())).toBe(false);
    // Volba okna půdorysu a rozepsaný panel se řezu netýkají.
    const other = Object.values(s.model.views).find((v) => v.storeyId !== s.storeyId)!.id;
    expect(painted(sec, () => setWindowView(s, 1, other))).toBe(false);
    const front = attachSection(s, houseSection(s.model), 1);
    s.changed();
    expect(painted(front, () => s.changed())).toBe(false);
    activate(s, 1);
    expect(painted(front, () => s.changed())).toBe(true);
    activate(s, 0);
    expect(painted(front, () => s.changed())).toBe(false);
  });

  it('fronta K3-1: vše, co do řezu vstupuje, neaktivní okno řezu překreslí hned', () => {
    const { s, sec, painted } = setup();
    const id = houseSection(s.model);
    const wall = wallOf(s);
    const steps: Record<string, () => void> = {
      výběr: () => (s.selection.only('wallIds', [wall]), s.changed()),
      'zrušení výběru': () => (s.selection.clear(), s.changed()),
      nástroj: () => s.setTool('dimension'),
      podklad: () => ((s.paper = s.paper === 'light' ? 'dark' : 'light'), s.changed()),
      'tloušťky čar': () => ((s.screen = { ...s.screen, trueWeight: !s.screen.trueWeight }), s.changed()),
      'měřítko řezu': () => s.run('section.update', { sectionId: id, scale: 20 }),
      'posun stěny': () => s.run('selection.move', { wallIds: [wall], vector: { x: 40, y: 25 } }),
      Zpět: () => s.editor.undo(),
      Znovu: () => s.editor.redo(),
      'velikost plátna': () => (sec.v.resize(500, 300), s.changed()),
    };
    for (const [name, step] of Object.entries(steps)) {
      s.changed();
      expect(painted(sec, step), name).toBe(true);
      expect(
        painted(sec, () => s.changed()),
        `${name} – podruhé`,
      ).toBe(false);
    }
    expect(painted(sec, () => sec.paint())).toBe(true);
  });

  it('revize 58-1 / c: pohyb myši, posun a zoom aktivního okna ostatní okna nevykreslí', () => {
    const { active, passive, sec, painted } = setup();
    const p = calls(passive);
    const q = calls(sec);
    expect(
      painted(active, () => {
        for (let i = 0; i < 10; i++) active.controller.move(at(100 + i * 9, 200 + i * 7));
        active.controller.down({ ...at(300, 300), button: 1 });
        active.controller.move(at(330, 320));
        active.controller.up({ ...at(330, 320), button: 1 });
        active.controller.wheel(400, 400, { deltaY: -240 });
      }),
    ).toBe(true);
    expect(calls(passive)).toBe(p);
    expect(calls(sec)).toBe(q);
  });

  it('revize 58-1 / d: po přepnutí aktivního okna si okna role vymění a neovlivní se', () => {
    const { s, active, passive, painted } = setup();
    // Přepnutí: obě okna se vykreslí (jedno získá překryv nástroje, druhé ho ztratí).
    const a = calls(active);
    expect(painted(passive, () => activate(s, 1))).toBe(true);
    expect(calls(active)).toBeGreaterThan(a);
    const idle = calls(active);
    const zoom = s.windows[0]!.viewport.s;
    expect(
      painted(passive, () => {
        for (let i = 0; i < 5; i++) passive.controller.move(at(100 + i * 9, 200 + i * 7));
        passive.controller.wheel(300, 300, { deltaY: -240 });
      }),
    ).toBe(true);
    // První okno se pohybem ani zoomem druhého nevykreslilo a jeho výřez se nezměnil.
    expect(calls(active)).toBe(idle);
    expect(s.windows[0]!.viewport.s).toBe(zoom);
    expect(s.windows[1]!.viewport.s).not.toBe(zoom);
    expect(painted(active, () => activate(s, 0))).toBe(true);
  });
});

describe('revize 58-1: komponenty překreslované při pohybu kurzoru', () => {
  it('revize 58-1: `useCursor` používá jen překryv plátna, stavový řádek a přiblížení', () => {
    const root = join(__dirname, '..');
    const users: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, e.name);
        if (e.isDirectory()) walk(path);
        else if (/\.tsx$/.test(e.name) && /\buseCursor\(/.test(readFileSync(path, 'utf8')))
          users.push(path.slice(root.length + 1).replaceAll('\\', '/'));
      }
    };
    walk(root);
    expect(users.sort()).toEqual([
      'ui/Overlays.tsx',
      'ui/bottom/groups.tsx',
      // Přiblížení a stavový řádek editoru skříně (R7 A) – jen tyto dvě části jeho lišty.
      'ui/cabinet-editor/EditorBar.tsx',
      // Míra na osu zařizovacího předmětu (jen její řádek, ne celý panel).
      'ui/fixtures/AxisBox.tsx',
      'ui/layout/BottomBar.tsx',
    ]);
  });
});
