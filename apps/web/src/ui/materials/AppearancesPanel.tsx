// Panel Povrchy (navrh-povrchove-srafy 4.7, Rozhodl Code 22; pokyn uživatele 2026-12-11): knihovna povrchů
// jako strom s hledáním; povrch se táhne myší na plochu ve 3D (jako knihovna materiálů v Twinmotionu).
// Puštění = příkaz surface.paint (view3d/use-appearance-drop.ts). Za přepínačem povrchove-srafy.
import { searchAppearances } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { AppearanceTree } from './AppearanceTree.tsx';

export function AppearancesPanel({ s }: { s: Session }) {
  const [q, setQ] = useState('');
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
      <AppearanceTree list={list} open={!!q} value={null} drag />
    </section>
  );
}
