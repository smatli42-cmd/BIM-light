// Průchod nábytkem 2 (2026-12-27): pult, ostrůvek, lavice v nice a skříň pod šikminou postavené jen myší.
import { assemblyView, doorHingeCount, tableTemplate, type Id, type Vec2 } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { MirrorTool } from '../../interaction/tools/commands/transform-tools.ts';
import { fieldKeepsKey, watchFields } from '../../keys/field.ts';
import { PIECES } from '../../session/new-furniture-pieces.ts';
import { asmRig } from '../../testing/asm-rig.tsx';
import { menuRig } from '../../testing/menu-rig.tsx';
import { El, installDom, must } from '../../testing/tiny-dom.ts';
import { elementsWord } from '../content-list/types.ts';
import { searchFns } from './search.ts';

installDom();
const { MenuPanel } = await import('./MenuPanel.tsx');
const { AssemblyMenu } = await import('./assembly/AssemblyMenu.tsx');
const { FrontPic } = await import('../assembly-editor/assembly-pics.tsx');
const { Fittings } = await import('../cabinet-panel/groups-adv.tsx');
const { Num } = await import('../cabinet-panel/fields.tsx');
const { forgetView, useKeptView } = await import('../cabinet-editor/kept-view.ts');
const { PartsTable } = await import('../cabinet/CabinetParts.tsx');
const P = 'průchod nábytkem 2';

function draw(node: Parameters<typeof render>[0]): El {
  const root = new El('div');
  act(() => render(node, root as never));
  return root;
}
const all = (n: El, test: (e: El) => boolean): El[] => [
  ...(test(n) ? [n] : []),
  ...(n.childNodes as El[]).flatMap((c) => (c instanceof El ? all(c, test) : [])),
];

const textOf = (n: El): string => n.data + (n.childNodes as El[]).map(textOf).join('');

describe(P, () => {
  it(`${P}: výpis kování počítá závěsy dvířek jednou`, () => {
    const r = menuRig(MenuPanel, 'skrin');
    const doors = r.c().boards.filter((b) => b.role === 'door');
    const count = doors.reduce((n, b) => n + doorHingeCount(b), 0);
    const text = textOf(draw(<Fittings ctx={{ s: r.s, c: r.c() } as never} />));
    expect(count).toBeGreaterThan(0);
    expect(text.match(/závěs|pant /gi)).toHaveLength(1);
    expect(text).toContain(`${count}×`);
  });

  it(`${P}: míry v poli i v seznamu dílců mají desetinnou čárku`, () => {
    const num = draw(<Num label="Šířka" testid="n" value={161.7} on={() => undefined} />);
    expect(must(all(num, (e) => e.localName === 'input')[0]).value).toBe('161,7');
    const r = menuRig(MenuPanel, 'skrin');
    const boardId = must(r.c().boards[0]).id;
    r.s.run('cabinet.setBoard', { cabinetId: r.id, boardId, length: 300.7 });
    const text = textOf(draw(<PartsTable s={r.s} c={r.c()} />));
    expect(text).toContain('300,7');
    expect(text).not.toMatch(/\d\.\d/);
  });

  it(`${P}: po návratu do editoru zůstane pohled, který byl otevřený; zavřená záložka začne čelem`, () => {
    const { s } = menuRig(MenuPanel, 'skrin');
    let set: (k: string) => void = () => undefined;
    const Probe = () => {
      const [view, to] = useKeptView(s, 0, 'a', 'front');
      set = to;
      return <i>{view}</i>;
    };
    draw(<Probe />);
    act(() => set('3d'));
    expect(textOf(draw(<Probe />))).toBe('3d');
    forgetView(s, 0, 'a');
    expect(textOf(draw(<Probe />))).toBe('front');
  });

  it(`${P}: kusy se počítají česky – 1 prvek, 2 prvky, 5 prvků`, () => {
    expect([1, 2, 5].map(elementsWord)).toEqual(['1 prvek', '2 prvky', '5 prvků']);
  });

  it(`${P}: hledání najde ostrůvek, výdejní pult a zaoblený roh desky`, () => {
    const words = (w: string) => PIECES.filter((x) => x.words?.includes(w)).map((x) => x.id);
    expect(words('ostrůvek')).toEqual(['d_kuchS', 'd_sestava']);
    expect(words('výdejní')).toEqual(['d_pult']);
    const r = menuRig(MenuPanel, 'skrin');
    expect(searchFns(r.s, r.c(), 'zaoblený roh').map((f) => f.id)).toContain('obrys');
  });

  it(`${P}: v čele ostrůvku je přední řada před zadní, stůl má nohy místo plného obdélníku`, () => {
    const r = asmRig(AssemblyMenu);
    const at = { storeyId: must(r.s.model.cabinets[r.lower[0] as Id]).storeyId, elevation: 0 };
    const add = (name: string, p: object) => {
      const out = r.s.run(name, { ...at, ...p });
      const memberIds = out.ok ? [out.created[0] as Id] : [];
      expect(out.ok ? '' : out.error.message).toBe('');
      expect(r.s.run('assembly.addMember', { assemblyId: r.id, memberIds })).toMatchObject({ ok: true });
      return memberIds[0] as Id;
    };
    const size = { width: 600, height: 850, depth: 560 };
    const back = add('cabinet.create', { ...size, point: { x: 600, y: 1400 }, angle: 180 });
    const { key: _k, category: _c, ...dining } = must(tableTemplate('table-dining'));
    const table = add('cabinet.createTable', { ...dining, point: { x: 2400, y: 0 } });
    const v = assemblyView(r.s.model, r.a());
    const pic = (pieces: typeof v.pieces) => {
      const at0 = { x: 0, y: 0, k: 1 };
      return all(
        draw(<FrontPic m={r.s.model} v={{ ...v, pieces }} at={at0} sel={[]} full />),
        (e) => e.localName === 'rect',
      ).map((e) => e.getAttribute('class'));
    };
    const only = (id: Id) => must(v.pieces.find((q) => q.id === id));
    const front = must(v.pieces.find((q) => q.id === r.lower[0]));
    expect(pic([front, only(back)])).toEqual([...pic([only(back)]), ...pic([front])]);
    expect(pic([only(table)])).toEqual(Array(5).fill('d-bd'));
  });

  it(`${P}: Zrcadlit se přichytí k rohu vybrané skříně`, () => {
    const r = menuRig(MenuPanel, 'skrin');
    r.s.selection.setKinds({ cabinetIds: [r.id] });
    const tool = new MirrorTool(r.s);
    const { x, y } = r.c().position;
    const world: Vec2 = { x: x + 3, y: y - 2 };
    const off = { shift: false, ctrl: false, alt: false };
    tool.move({ screen: { x: 0, y: 0 }, world, button: 0, ...off });
    expect(tool.overlay().snap?.point).toEqual({ x, y });
  });

  it(`${P}: Ctrl+Z hned po zapsání míry Enterem vrátí míru, při psaní jen text pole`, () => {
    const on: Record<string, (e: unknown) => void> = {};
    watchFields({ addEventListener: (k: string, f: never) => void (on[k] = f) } as never);
    const make = (inDialog: boolean) => ({
      ...{ tagName: 'INPUT', type: 'text' },
      closest: () => (inDialog ? {} : null),
    });
    const keeps = (target: object) => fieldKeepsKey({ target, key: 'z', ctrlKey: true, metaKey: false });
    const field = make(false);
    on['input']?.({ target: field });
    expect(keeps(field)).toBe(true);
    on['keydown']?.({ target: field, key: 'Enter' });
    expect(keeps(field)).toBe(false);
    on['input']?.({ target: field });
    expect(keeps(field)).toBe(true);
    const name = make(true);
    on['keydown']?.({ target: name, key: 'Enter' });
    expect(keeps(name)).toBe(true);
  });
});
