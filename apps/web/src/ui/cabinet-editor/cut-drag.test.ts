// Značka řezu v čele a v půdorysu editoru myší (připomínka uživatele 2026-12-27): klik na šipku otočí, tah posune,
// číslo míry pod značkou zůstane k přepsání.
import { cabinetBox, viewMap, type Id, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { must } from '../../testing/tiny-dom.ts';
import { cutHit, type CutView } from './cut-drag.ts';
import { down, type Ui } from './editor-input.ts';
import type { DimLabel } from './front-overlay.ts';

const P = 'připomínka uživatele 2026-12-27 / řez editoru 3';

function open(view: CutView) {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { width: 1000, height: 2000, depth: 600, doors: 0, shelves: 0 };
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size });
  const id = (r.ok ? r.created[0] : '') as Id;
  s.run('cabinet.setEditorCut', { cabinetId: id, at: 500 });
  const c = () => must(s.model.cabinets[id]);
  const v = new Viewport();
  v.resize(800, 800);
  Object.assign(v, { s: 0.3, ox: 200, oy: 700 });
  const k = cabinetBox(c());
  // Pod spodní hranou kresby (čelo: podlaha, půdorys: přední hrana) je konec značky.
  const base = v.toScreen(viewMap(s.model, c(), view).to({ x: k.x + 500, y: view === 'front' ? 0 : k.y }));
  const find = (part: string): Vec2 => {
    for (let y = -90; y <= 90; y += 2)
      for (let x = -40; x <= 40; x += 2) {
        const q = { x: base.x + x, y: base.y + y };
        if (cutHit(v, s.model, c(), view, q) === part) return q;
      }
    throw new Error(`na plátně není ${part}`);
  };
  const dims: DimLabel[] = [];
  const ui: Ui = {
    labels: [],
    onDim: (l: DimLabel) => dims.push(l),
    cut: null,
    hover: null,
  } as unknown as Ui;
  const press = (q: Vec2) =>
    down(s, id, view, v, q, { button: 0, preventDefault: () => undefined } as MouseEvent, ui);
  return { s, c, v, ui, dims, find, press };
}

describe.each(['front', 'plan'] as const)(`${P}: pohled %s`, (view) => {
  it(`${P}: klik na šipku řez otočí a druhý klik vrátí`, () => {
    const e = open(view);
    must(e.press(e.find('arrow'))).click?.();
    expect(e.c()).toMatchObject({ editorCut: 500, editorLook: 'right' });
    must(e.press(e.find('arrow'))).click?.();
    expect(e.c().editorLook).toBe('left');
  });

  it(`${P}: tah řez posune jedním krokem Zpět`, () => {
    const e = open(view);
    const host = must(e.press(e.find('line')));
    const before = e.s.model;
    host.begin();
    host.apply({ x: 123, y: 0 }, true);
    expect(e.s.model).toBe(before);
    host.commit();
    expect(Math.abs(must(e.c().editorCut) - 623)).toBeLessThan(30);
    e.s.undo();
    expect(e.c().editorCut).toBe(500);
  });

  it(`${P}: číslo míry pod značkou se klikem otevře k přepsání, řez se nepohne`, () => {
    const e = open(view);
    const q = e.find('line');
    e.ui.labels = [{ dim: { value: 1000, target: { kind: 'width' } }, ...q, hw: 15, hh: 9 } as DimLabel];
    expect(e.press(q)).toBeNull();
    expect(e.dims).toHaveLength(1);
    expect(e.c()).toMatchObject({ editorCut: 500 });
  });
});
