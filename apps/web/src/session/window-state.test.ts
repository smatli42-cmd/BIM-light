// Přechody mezi grafickým editorem okna a editorem typů (připomínka uživatele 2026-12-10, Rozhodl Code 34).
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from './session.ts';
import { liveEditor } from '../ai/live/live-editor.ts';
import {
  closeWindowEditor,
  openWindowEditor,
  openWindowEditorKind,
  switchWindowEditor,
  windowUi,
} from './window-state.ts';

function setup() {
  const s = new Session();
  const r = s.run('windowType.create', { template: 'okno-1k' });
  return { s, typeId: r.ok ? (r.created[0] as Id) : '' };
}

describe('STAV-okna-dvere Rozhodl Code 34: dva editory okna', () => {
  it('editor okna otevřený z výkresu se po Hotovo vrátí do výkresu', () => {
    const { s, typeId } = setup();
    openWindowEditor(s, typeId);
    closeWindowEditor(s);
    expect(windowUi(s).editor).toBeNull();
    expect(s.typeEditor).toBeNull();
  });

  it('editor okna otevřený z editoru typů se po Hotovo vrátí na týž typ', () => {
    const { s, typeId } = setup();
    s.typeEditor = typeId;
    openWindowEditor(s, typeId, true);
    expect(s.typeEditor).toBeNull();
    closeWindowEditor(s);
    expect(windowUi(s).editor).toBeNull();
    expect(s.typeEditor).toBe(typeId);
  });

  it('tlačítka ⇄ přepínají oba směry na týž typ (připomínka uživatele 2026-12-10)', () => {
    const { s, typeId } = setup();
    openWindowEditor(s, typeId);
    switchWindowEditor(s, 'types', typeId);
    expect(windowUi(s).editor).toBeNull();
    expect(openWindowEditorKind(s)).toEqual({ open: 'types', typeId });
    switchWindowEditor(s, 'graphic', typeId);
    expect(openWindowEditorKind(s)).toEqual({ open: 'graphic', typeId });
    // Otevřený z editoru typů: Hotovo se vrátí zpět.
    closeWindowEditor(s);
    expect(openWindowEditorKind(s)).toEqual({ open: 'types', typeId });
  });

  it('kontrola rozdílu: zavřít editor okna nezavře editor typu stěny; opakované graphic zachová návrat', () => {
    const { s, typeId } = setup();
    s.typeEditor = s.wallTypeId;
    switchWindowEditor(s, 'none', '');
    expect(s.typeEditor).toBe(s.wallTypeId);
    s.typeEditor = typeId;
    switchWindowEditor(s, 'graphic', typeId);
    windowUi(s).editor!.tool = 'cols';
    switchWindowEditor(s, 'graphic', typeId);
    expect(windowUi(s).editor!.tool).toBe('cols');
    closeWindowEditor(s);
    expect(openWindowEditorKind(s)).toEqual({ open: 'types', typeId });
  });

  it('základy 6, 15: přepnutí editorů jde i příkazem app.editor (stejná funkce jako tlačítka)', () => {
    const { s, typeId } = setup();
    expect(liveEditor(s, { open: 'graphic', typeId })).toMatchObject({ ok: true, data: { open: 'graphic' } });
    // Bez typeId platí typ otevřeného editoru.
    expect(liveEditor(s, { open: 'types' })).toMatchObject({ ok: true, data: { open: 'types', typeId } });
    expect(liveEditor(s, { open: 'none' })).toMatchObject({ ok: true, data: { open: 'none' } });
    expect(liveEditor(s, { open: 'types' })).toMatchObject({ ok: false });
    expect(liveEditor(s, { open: 'jinam', typeId })).toMatchObject({ ok: false });
  });
});
