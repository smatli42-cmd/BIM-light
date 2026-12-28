// Návrat chování nového kusu, které zmizelo s novým levým menu (pokyn uživatele 2026-12-27): poslední míry, police a
// dvířka, vkládání dál bez Shiftu a naposledy použité atypy.
import { AtypLibraryStore, MemoryPlatform, type Cabinet, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import * as lib from '../../../session/atyp-library.ts';
import { newFurniture, openNewFurniture } from '../../../session/new-furniture.ts';
import { editorOpenFor } from '../../../session/section-windows.ts';
import { Session } from '../../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../../testing/tiny-dom.ts';

installDom();
const { NewPanel } = await import('./NewPanel.tsx');
const N = (n: number) => `pokyn uživatele 2026-12-27 / návrat chování ${n}`;

function rig(s = new Session()) {
  openNewFurniture(s);
  const root = new El('div');
  const draw = () => act(() => render(<NewPanel s={s} />, root as never));
  draw();
  const tap = (...testids: string[]) =>
    testids.forEach((t) => {
      act(() => fire(byId(root, t), 'click'));
      draw();
    });
  const fill = (testid: string, value: number) => {
    const input = byId(root, testid);
    fire(input, 'input', { currentTarget: Object.assign(input, { value: String(value) }) });
    fire(input, 'blur');
    draw();
  };
  const check = (testid: string) => {
    fire(byId(root, testid), 'change', { currentTarget: { checked: true } });
    draw();
  };
  const put = (x: number) => {
    const at = { x, y: 4000 };
    const mods = { shift: false, ctrl: false, alt: false };
    s.tool.down({ screen: at, world: at, button: 0, ...mods });
    draw();
  };
  const cabinets = () => Object.values(s.model.cabinets) as Cabinet[];
  const roles = (c: Cabinet | undefined, role: string) =>
    must(c).boards.filter((b) => b.role === role).length;
  return { s, draw, tap, check, fill, put, cabinets, roles, ids: () => ids(root) };
}

describe(N(5), () => {
  it(`${N(5)}: prázdný korpus má počet polic a dvířka předem, vloží je jeden příkaz`, () => {
    const r = rig();
    r.tap('cm-new-d_prazdny', 'cm-new-shelves-plus', 'cm-new-shelves-plus', 'cm-new-doors-2');
    const was = r.s.editor.mark().seq;
    r.put(5000);
    expect(r.s.editor.mark().seq - was).toBe(1);
    expect(r.roles(r.cabinets()[0], 'shelfAdjustable')).toBe(2);
    expect(r.roles(r.cabinets()[0], 'door')).toBe(2);
  });

  it(`${N(5)}: další skříň začíná posledními mírami, policemi a dvířky; Výchozí míry je vrátí`, () => {
    const r = rig();
    r.tap('cm-new-d_prazdny');
    const start = newFurniture(r.s).size;
    expect(r.ids()).not.toContain('cm-new-reset');
    r.fill('cm-new-width', 1234);
    r.tap('cm-new-shelves-plus', 'cm-new-doors-1');
    r.put(5000);
    const next = rig(r.s);
    next.tap('cm-new-d_prazdny');
    expect(newFurniture(r.s)).toMatchObject({ size: { width: 1234 }, empty: { shelves: 1, doors: 1 } });
    next.tap('cm-new-reset');
    expect(newFurniture(r.s)).toMatchObject({ size: start, empty: { shelves: 0, doors: 0 } });
    expect(next.ids()).not.toContain('cm-new-reset');
  });

  it(`${N(5)}: míry si pamatuje každý druh zvlášť, označení se nepřenáší`, () => {
    const r = rig();
    r.tap('cm-new-d_dvirka');
    const other = newFurniture(r.s).size.width;
    r.tap('cm-back', 'cm-new-d_prazdny');
    r.fill('cm-new-width', 1234);
    r.tap('cm-back', 'cm-new-d_dvirka');
    expect(newFurniture(r.s)).toMatchObject({ size: { width: other }, mark: '' });
  });

  it(`${N(5)}: Vkládat dál vloží levým klikem víc kusů bez Shiftu; výchozí je editor po jednom kusu`, () => {
    const r = rig();
    r.tap('cm-new-d_dvirka');
    r.check('cm-new-again');
    [3000, 5000, 7000].forEach(r.put);
    expect(r.cabinets()).toHaveLength(3);
    expect(r.s.tool.id).toBe('newFurniture');
    expect(r.cabinets().some((c) => editorOpenFor(r.s, c.id))).toBe(false);
    const next = rig(r.s);
    next.tap('cm-new-d_dvirka');
    next.put(9000);
    expect(r.s.tool.id).toBe('select');
    expect(editorOpenFor(r.s, must(r.cabinets()[3]).id)).toBe(true);
  });
});

describe(N(6), () => {
  it(`${N(6)}: čtyři naposledy použité atypy jsou v přehledu od posledního a vloží se na jeden klik`, async () => {
    const s = new Session();
    lib.useAtypLibraryStore(new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-27T10:00:00Z'))));
    await lib.refreshAtypLibrary();
    const storeyId = Object.keys(s.model.storeys)[0] as Id;
    const made = s.run('cabinet.create', {
      storeyId,
      point: { x: 0, y: 0 },
      width: 600,
      height: 800,
      depth: 500,
    });
    const source = must(made.ok ? made.created[0] : null);
    for (const name of ['Bar', 'Botník', 'Pult', 'Regál', 'Spíž'])
      await lib.saveToAtypLibrary(s, source, { name });
    const all = [...lib.atypLibraryState().entries.values()].map((e) => `cm-new-atyp-${e.id}`);
    expect(all).toHaveLength(5);
    const r = rig(s);
    r.draw();
    expect(r.ids().filter((t) => t.startsWith('cm-new-atyp-'))).toEqual([]);
    for (const t of all) {
      openNewFurniture(s);
      r.draw();
      r.tap('cm-new-tab-sestavy', 'cm-new-d_atyp', t);
    }
    const next = rig(s);
    const last = next.ids().filter((t) => t.startsWith('cm-new-atyp-'));
    expect(last).toEqual([...all].reverse().slice(0, 4));
    next.tap(must(last[1]));
    expect(lib.atypPlacing(s)?.id).toBe(must(last[1]).replace('cm-new-atyp-', ''));
  });
});
