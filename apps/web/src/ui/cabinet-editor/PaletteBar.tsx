// Paleta dekorů v liště editoru skříně (připomínka uživatele 2026-12-11 / 7, E3): políčka barev dekorů
// a na co působí – výběr (vybrané dílce, bez výběru celá skříň), čela, role vybraného dílce, celá skříň.
import { CABINET_PALETTE, paletteColor, type Cabinet } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { paint, type PaintMode } from './editor-actions.ts';

const MODES: readonly [PaintMode, string][] = [
  ['auto', 'Výběr'],
  ['fronts', 'Čela'],
  ['role', 'Role'],
  ['cabinet', 'Skříň'],
];

export function PaletteBar({ s, c }: { s: Session; c: Cabinet }) {
  const [mode, setMode] = useState<PaintMode>('auto');
  return (
    <span class="cab-toolgroup cab-palette" data-testid="tb-palette">
      <select
        data-testid="tb-paint-target"
        title="Na co dekor: vybrané dílce (bez výběru celá skříň), čela, role vybraného dílce, celá skříň"
        value={mode}
        onChange={(e) => setMode(e.currentTarget.value as PaintMode)}
      >
        {MODES.map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
      {CABINET_PALETTE.map((p) => (
        <button
          key={p.key}
          type="button"
          class="cab-swatch"
          data-testid={`tb-paint-${p.key}`}
          title={`Dekor ${p.decor}`}
          aria-label={`Dekor ${p.decor}`}
          style={{ background: paletteColor(p.key) }}
          onClick={() => paint(s, c, p.key, mode)}
        />
      ))}
    </span>
  );
}
