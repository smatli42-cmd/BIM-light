// Tloušťka a barva čáry 2D kresby (návrh Editor 2D -2, 4.5; ED2, pokyn uživatele 2026-12-15 „vyberu tloušťku
// čáry a barvu a kreslím“): tloušťka v mm z tabulky per (řada ISO 128) s náhledem, na konci Podle stylu; barva
// z palety nebo vlastní. Uloží se číslo pera (základ 32) a barva u položky; slovo „pero“ uživatel nevidí.
import { DRAFT_ROLES, DRAFT_ROLE_NAMES, type DraftRole } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { PX_PER_PAPER_MM } from '../../render/primitives.ts';
import { MIXED, MixedOption } from '../kit/mixed.tsx';

/** Paleta barev (null = automatická: černá na světlém papíře, AutoCAD barva 7). */
export const LINE_PALETTE: readonly { color: string | null; name: string }[] = [
  { color: null, name: 'Automatická (černá)' },
  { color: '#d32f2f', name: 'Červená' },
  { color: '#ef6c00', name: 'Oranžová' },
  { color: '#f9a825', name: 'Žlutá' },
  { color: '#388e3c', name: 'Zelená' },
  { color: '#00838f', name: 'Tyrkysová' },
  { color: '#1565c0', name: 'Modrá' },
  { color: '#8e24aa', name: 'Fialová' },
  { color: '#808080', name: 'Šedá' },
];

/** Tloušťka pera v mm (první měřítko; výchozí tabulka ISO je stejná ve všech). */
export const widthOf = (s: Session, pen: number): number =>
  s.model.display.penTable.pens.find((p) => p.pen === pen)?.widths[0] ?? 0.25;

export const mm = (w: number) => `${String(w).replace('.', ',')} mm`;

export function WidthSwatch({ width, color }: { width: number | null; color: string | null }) {
  const px = width === null ? 1 : Math.max(1, width * PX_PER_PAPER_MM * 1.5);
  return (
    <svg class="line-swatch" width={72} height={12} data-testid="line-width-swatch" aria-hidden="true">
      <line
        x1={2}
        y1={6}
        x2={70}
        y2={6}
        stroke={color ?? 'currentColor'}
        stroke-width={px}
        stroke-dasharray={width === null ? '3 2' : undefined}
      />
    </svg>
  );
}

/** Role čáry v bloku (volitelná pomůcka; null = bez role, undefined = vybrané čáry se liší). */
export function RoleField(p: { role: DraftRole | null | undefined; on: (role: DraftRole | null) => void }) {
  return (
    <label>
      Role čáry
      <select
        data-testid="draft-role"
        value={p.role === undefined ? MIXED : (p.role ?? '')}
        onChange={(e) => p.on((e.currentTarget.value as DraftRole) || null)}
      >
        <MixedOption on={p.role === undefined} />
        <option value="">bez role (jak je nakresleno)</option>
        {DRAFT_ROLES.map((r) => (
          <option key={r} value={r}>
            {DRAFT_ROLE_NAMES[r]}
          </option>
        ))}
      </select>
    </label>
  );
}
