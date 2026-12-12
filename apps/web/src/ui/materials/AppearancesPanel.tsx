// Panel Povrchy (navrh-povrchove-srafy 4.7, Rozhodl Code 22, 25; pokyny uživatele 2026-12-11 a 2026-12-12):
// knihovna povrchů jako strom s hledáním – rychlý výběr a tažení myší na plochu ve 3D (jako knihovna materiálů
// v Twinmotionu). Puštění = příkaz surface.paint (view3d/use-appearance-drop.ts). Úpravy povrchu jen na
// jednom místě: „Upravit v editoru typů“ otevře záložku Povrchy. Za přepínačem povrchove-srafy.
import { searchAppearances } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { APPEARANCES_TAB } from '../type-editor/appearance-tab.ts';
import { AppearanceTree } from './AppearanceTree.tsx';

export function AppearancesPanel({ s }: { s: Session }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const list = searchAppearances(s.model.display, q);
  return (
    <section class="appearances-panel" data-testid="appearances">
      <input
        type="search"
        placeholder="Hledat povrch (cihla, dub, RAL…)"
        data-testid="appearances-search"
        value={q}
        onInput={(e) => setQ(e.currentTarget.value)}
      />
      <p class="hint">
        Přetáhněte povrch na plochu ve 3D okně. Se Shiftem přetře všechny plochy prvku se stejným povrchem.
      </p>
      <button
        type="button"
        data-testid="appearances-edit"
        onClick={() => openTypeEditor(s, picked ?? APPEARANCES_TAB)}
      >
        Upravit v editoru typů
      </button>
      <AppearanceTree list={list} open={!!q} value={picked} drag pick={setPicked} />
    </section>
  );
}
