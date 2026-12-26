// Editor skříně E1 (docs/navrh-editor-skrine.md 2.1): otevírá se jako záložka pracovního okna – tlačítkem,
// dvojklikem / Ctrl+T na vybranou skříň i nástrojem AI app.editor { open: 'cabinet' }; smazaná skříň = zpět.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { liveEditor } from '../ai/live/live-editor.ts';
import { createCabinet } from './cabinet-create.ts';
import { openSelectedSettings } from './frame-dialog.ts';
import { openCabinetEditor, windowCabinet } from './section-windows.ts';
import { newFurniture } from './new-furniture.ts';
import { Session } from './session.ts';
import { currentTab } from './tabs.ts';

const N = 'navrh-editor-skrine 2.1';

function setup() {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, width: 800, height: 900, depth: 500 });
  return { s, id: r.ok ? (r.created[0] as Id) : '' };
}

describe(N, () => {
  it(`${N}: tlačítko otevře editor jako záložku okna; po smazání skříně okno ukáže zase půdorys`, () => {
    const { s, id } = setup();
    openCabinetEditor(s, id);
    expect(windowCabinet(s, s.active)).toBe(id);
    expect(currentTab(s, s.windows[s.active]!)).toEqual({ kind: 'cabinet', id });
    s.run('selection.delete', { cabinetIds: [id] });
    expect(windowCabinet(s, s.active)).toBeNull();
  });

  it(`${N}: dvojklik / Ctrl+T na vybranou skříň otevře editor`, () => {
    const { s, id } = setup();
    s.selection.only('cabinetIds', [id]);
    expect(openSelectedSettings(s)).toBe(true);
    expect(windowCabinet(s, s.active)).toBe(id);
  });

  it(`${N}: AI app.editor { open: 'cabinet' } otevře editor; neznámá skříň = chyba`, () => {
    const { s, id } = setup();
    expect(liveEditor(s, { open: 'cabinet', cabinetId: 'x' }).ok).toBe(false);
    expect(liveEditor(s, { open: 'cabinet', cabinetId: id })).toEqual({ ok: true, data: { cabinetId: id } });
  });
});

describe('připomínka uživatele 2026-12-11 / 3', () => {
  it('připomínka 3: nový prázdný korpus je bez polic a dvířek, dělí se až v editoru', () => {
    const s = new Session();
    const id = createCabinet(s, { ...newFurniture(s).empty, width: 800, height: 900, depth: 500 }) ?? '';
    const c = s.model.cabinets[id];
    expect(c?.corpus?.width).toBe(800);
    expect(c?.boards.filter((b) => /shelf|door/.test(b.role))).toEqual([]);
  });
});
