// Přechody mezi grafickým editorem okna a editorem typů (připomínka uživatele 2026-12-10, Rozhodl Code 34).
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from './session.ts';
import { closeWindowEditor, openWindowEditor, windowEditorToTypes, windowUi } from './window-state.ts';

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

  it('tlačítko Editor typů zavře grafický editor a otevře editor typů na týž typ', () => {
    const { s, typeId } = setup();
    openWindowEditor(s, typeId);
    windowEditorToTypes(s);
    expect(windowUi(s).editor).toBeNull();
    expect(s.typeEditor).toBe(typeId);
  });
});
