// Editor skříně: políčko kóty, tah čekající na číslo, formulář uložení, odmítnuté číslo (revize 2026-12-24 RN-62 až RN-65, RN-70).
import { editorDragAt, frontViewMap, laidSpaces, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it, vi } from 'vitest';
import { runLiveTool } from '../../ai/live/live-runner.ts';
import { Viewport } from '../../canvas/viewport.ts';
import { pickBoard, pickSpaces } from '../../session/cabinet-board.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { DimInput } = await import('./DimInput.tsx');
const { attachEditorInput } = await import('./editor-host.ts');
const { boardDragOn } = await import('./board-drag.ts');
const { CabinetEditorHead } = await import('./CabinetEditorHead.tsx');
const { MenuPanel } = await import('../cabinet-menu/MenuPanel.tsx');

function cab(s = new Session(), width = 818, name?: string) {
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, width, height: 2000, depth: 600 });
  const id = (r.ok ? r.created[0] : '') as Id;
  if (name) s.run('cabinet.update', { cabinetId: id, name });
  return { s, id, c: () => must(s.model.cabinets[id]) };
}
const label = (kind: string, value: number) =>
  ({ dim: { value, target: { kind } }, x: 0, y: 0, hw: 10, hh: 10 }) as never;

it('STAV-nabytek (revize 2026-12-24): číslo rozepsané v kótě šířky se po kliknutí na kótu výšky nezapíše do výšky', () => {
  const k = cab();
  const root = new El('div');
  // Stejně jako EditorCanvas: {dim && <DimInput l={dim} />}
  const draw = (l: never) =>
    act(() =>
      render(
        <div>
          <DimInput s={k.s} id={k.id} view="front" l={l} done={() => undefined} />
        </div>,
        root as never,
      ),
    );
  draw(label('width', 818));
  byId(root, 'cab-dim-input').value = '900';
  draw(label('height', 2000));
  const f = byId(root, 'cab-dim-input');
  const shown = f.value;
  act(() => fire(f, 'keydown', { key: 'Enter' }));
  expect({ shown, height: must(k.c().corpus).height }).toEqual({ shown: '2000', height: 2000 });
});

/** Falešné okno prohlížeče a plátno: posluchače tahu jdou na window. */
function screen() {
  const on = new Map<string, Set<(e: unknown) => void>>();
  const add = (t: string, f: (e: unknown) => void) => void (on.get(t) ?? on.set(t, new Set()).get(t))?.add(f);
  const del = (t: string, f: (e: unknown) => void) => void on.get(t)?.delete(f);
  vi.stubGlobal('window', { addEventListener: add, removeEventListener: del });
  const send = (t: string, e: Record<string, unknown> = {}) => {
    const ev = { preventDefault: () => undefined, stopPropagation: () => undefined, ...e };
    for (const f of [...(on.get(t) ?? [])]) f(ev);
  };
  return { send, count: () => [...on.values()].reduce((n, x) => n + x.size, 0) };
}

function drag() {
  const k = cab();
  k.s.run('cabinet.splitSpace', { cabinetId: k.id, path: [], dir: 'cols' });
  const v = new Viewport();
  v.resize(800, 800);
  Object.assign(v, { s: 0.3, ox: 100, oy: 700 });
  const map = frontViewMap(k.s.model, k.c());
  const r = must(laidSpaces(k.c()).spaces[0]).rect;
  const at = v.toScreen(map(r.x1 + 9, 1000));
  expect(editorDragAt(k.s.model, k.c(), v.toWorld(at), 5 / v.s)?.kind).toBe('bar');
  const w = screen();
  // tiny-dom drží jeden posluchač na druh události, plátno jich má víc (tah, posun pohledu).
  const canvas = new El('canvas');
  const all: ((e: unknown) => void)[] = [];
  canvas.addEventListener = (t: string, h: unknown) =>
    void (t === 'mousedown' && all.push(h as (e: unknown) => void));
  const ui = { labels: [], onDim: () => undefined, cut: null, hover: null } as never;
  const off = attachEditorInput(canvas as never, k.s, k.id, 'front', true, v, ui, () => undefined);
  const e = (dx: number) => ({ button: 0, clientX: at.x + dx, clientY: at.y });
  const stop = { preventDefault: () => undefined, stopPropagation: () => undefined };
  for (const h of all) h({ ...stop, ...e(0) });
  w.send('mousemove', e(20));
  expect(boardDragOn()).toBe(true);
  return { ...k, w, off, e, ui };
}

it('STAV-nabytek (revize 2026-12-24): práce v panelu po puštění tahu s rozepsaným číslem se nezahodí', () => {
  const k = drag();
  k.w.send('keydown', { key: '5' });
  k.w.send('mouseup');
  k.w.send('mousedown', { target: null });
  // Uživatel klikne do panelu a změní skříň, pak v poli panelu potvrdí Enterem.
  expect(k.s.run('cabinet.setCorpus', { cabinetId: k.id, depth: 500 }).ok).toBe(true);
  k.w.send('keydown', { key: 'Enter' });
  expect(must(k.c().corpus).depth).toBe(500);
});

it.each(['Enter', 'Escape'])(
  'fronta-most-nazivo RC 2: zápis AI během tahu, který čeká na číslo, po klávese %s nezmizí',
  (end) => {
    const k = drag();
    k.w.send('keydown', { key: '5' });
    k.w.send('mouseup');
    const args = { name: 'AI', elevation: 30000, height: 3000 };
    expect(runLiveTool(k.s, 'command.run', { name: 'storey.create', args }).ok).toBe(true);
    // Rozepsaný tah se vrátil jako Esc, klávesa už nic neudělá.
    expect(boardDragOn()).toBe(false);
    k.w.send('keydown', { key: end });
    k.w.send('mousemove', k.e(30));
    expect(Object.values(k.s.model.storeys).map((x) => x.name)).toContain('AI');
    k.off();
  },
);

it('STAV-nabytek (revize 2026-12-24): zavřený pohled ukončí běžící tah příčky', () => {
  const k = drag();
  k.w.send('keydown', { key: '5' });
  k.w.send('mouseup');
  k.off(); // jiný velký pohled nebo zavřený editor
  expect({ drag: boardDragOn(), listeners: k.w.count() }).toEqual({ drag: false, listeners: 0 });
});

it('STAV-nabytek (revize 2026-12-24): formulář Uložit do knihovny patří skříni, u které se otevřel', () => {
  const s = new Session();
  const a = cab(s, 600, 'Spíž');
  const b = cab(s, 900, 'Knihovna');
  const root = new El('div');
  const draw = (k: typeof a) =>
    act(() =>
      render(
        <CabinetEditorHead s={s} index={0} c={k.c()} suffix="" view="Čelo" onParts={() => undefined} />,
        root as never,
      ),
    );
  draw(a);
  act(() => fire(byId(root, 'cab-editor-more'), 'click'));
  act(() => fire(byId(root, 'cab-editor-more-save'), 'click'));
  expect(byId(root, 'cab-save-type-name').value).toContain('Spíž');
  draw(b); // záložka druhé skříně ve stejném okně (ViewWindow kreslí okno bez key)
  let shown: string;
  try {
    shown = byId(root, 'cab-save-type-name').value;
  } catch {
    shown = 'Knihovna';
  }
  expect(shown).toContain('Knihovna');
});

it('STAV-nabytek (revize 2026-12-24): odmítnuté číslo jedné přihrádky neukazuje pole druhé', () => {
  const k = cab(undefined, 818);
  k.s.run('cabinet.splitSpace', { cabinetId: k.id, path: [], dir: 'cols' });
  pickSpaces(k.s, k.id, [[0]]);
  openMenuPage(k.s, k.c(), null, 'nastavit');
  const root = new El('div');
  const draw = () => act(() => render(<MenuPanel s={k.s} c={k.c()} />, root as never));
  draw();
  const f = byId(root, 'cm-clear-w');
  const was = f.value;
  f.value = '5000';
  act(() => fire(f, 'input'));
  act(() => fire(f, 'blur'));
  expect(k.s.toasts.length).toBe(1); // hodnota se nevejde
  pickSpaces(k.s, k.id, [[1]]);
  openMenuPage(k.s, k.c(), null, 'nastavit');
  draw();
  expect(byId(root, 'cm-clear-w').value).toBe(was);
});

it('STAV-nabytek (revize 2026-12-24): odmítnuté číslo jednoho dílce Enter nezapíše do druhého', () => {
  const k = cab(undefined, 818);
  k.s.run('cabinet.setSpace', { cabinetId: k.id, path: [], shelves: 2 });
  const [a, b] = k.c().boards.filter((x) => x.role.startsWith('shelf'));
  const root = new El('div');
  const draw = () => act(() => render(<MenuPanel s={k.s} c={k.c()} />, root as never));
  pickBoard(k.s, k.id, must(a).id);
  openMenuPage(k.s, k.c(), null, 'nastavit');
  draw();
  const f = byId(root, 'cabinet-board-length');
  const was = f.value;
  f.value = '-5';
  act(() => fire(f, 'input'));
  act(() => fire(f, 'blur'));
  expect(k.s.toasts.length).toBe(1);
  pickBoard(k.s, k.id, must(b).id);
  openMenuPage(k.s, k.c(), null, 'nastavit');
  draw();
  expect(byId(root, 'cabinet-board-length').value).toBe(was);
});

it('STAV-nabytek (revize 2026-12-24): lamely jdou přidat i po smazání dílce, který byl v poli Na', () => {
  const k = cab();
  const side = must(k.c().boards.find((b) => b.orientation !== 'flat'));
  openMenuPage(k.s, k.c(), 'lamely', 'pridat');
  const root = new El('div');
  const draw = () => act(() => render(<MenuPanel s={k.s} c={k.c()} />, root as never));
  draw();
  expect(k.s.run('cabinet.deleteBoards', { cabinetId: k.id, boardIds: [side.id] }).ok).toBe(true);
  draw();
  act(() => fire(byId(root, 'cm-slats-add'), 'click'));
  expect(k.s.toasts.map((t) => t.text)).toEqual([]);
  expect(k.c().slatClads?.length).toBe(1);
});
