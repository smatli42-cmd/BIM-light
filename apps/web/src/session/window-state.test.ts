// Členění okna v Editoru typů: otevření z výkresu a nástrojem app_editor (připomínka uživatele 2026-12-10,
// Rozhodl Code 34; dřív dva editory okna).
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from './session.ts';
import { liveEditor } from '../ai/live/live-editor.ts';
import { openWindowEditor, openWindowEditorKind, switchWindowEditor, windowUi } from './window-state.ts';

function setup() {
  const s = new Session();
  const r = s.run('windowType.create', { template: 'okno-1k' });
  return { s, typeId: r.ok ? (r.created[0] as Id) : '' };
}

describe('STAV-okna-dvere Rozhodl Code 34: členění a ostatní sekce okna', () => {
  it('úprava členění z výkresu otevře Editor typů na sekci Členění', () => {
    const { s, typeId } = setup();
    openWindowEditor(s, typeId);
    expect(s.typeEditor).toBe(typeId);
    expect(windowUi(s).section).toBe('grid');
    expect(openWindowEditorKind(s)).toEqual({ open: 'graphic', typeId });
    s.typeEditor = null;
    expect(openWindowEditorKind(s)).toEqual({ open: 'none', typeId: null });
  });

  it('z otevřeného Editoru typů zůstane týž typ, jen se otevře sekce Členění', () => {
    const { s, typeId } = setup();
    s.typeEditor = typeId;
    expect(openWindowEditorKind(s)).toEqual({ open: 'types', typeId });
    openWindowEditor(s, typeId);
    expect(s.typeEditor).toBe(typeId);
    expect(windowUi(s).section).toBe('grid');
  });

  it('přepnutí oběma směry na týž typ (připomínka uživatele 2026-12-10)', () => {
    const { s, typeId } = setup();
    openWindowEditor(s, typeId);
    switchWindowEditor(s, 'types', typeId);
    expect(windowUi(s).section).toBe('dims');
    expect(openWindowEditorKind(s)).toEqual({ open: 'types', typeId });
    switchWindowEditor(s, 'graphic', typeId);
    expect(openWindowEditorKind(s)).toEqual({ open: 'graphic', typeId });
  });

  it('kontrola rozdílu: zavřít editor okna nezavře editor typu stěny; opakované graphic nic nepřepne', () => {
    const { s, typeId } = setup();
    s.typeEditor = s.wallTypeId;
    switchWindowEditor(s, 'none', '');
    expect(s.typeEditor).toBe(s.wallTypeId);
    s.typeEditor = typeId;
    switchWindowEditor(s, 'graphic', typeId);
    // Okno sekci otevřelo; opakovaný příkaz ji znovu nevyžádá.
    windowUi(s).section = null;
    switchWindowEditor(s, 'graphic', typeId);
    expect(windowUi(s).section).toBeNull();
    switchWindowEditor(s, 'none', '');
    expect(s.typeEditor).toBeNull();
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
