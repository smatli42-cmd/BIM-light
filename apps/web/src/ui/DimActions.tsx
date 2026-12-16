// Nabídka vybrané kóty 2D (standard ručního kreslení 2.21, pokyn uživatele: volby na levý klik, pravé tlačítko
// jen zkratka): malé ⋯ vedle textu kóty a tytéž volby v panelu vlastností – Změnit rozměr… / Přepsat text… /
// Vrátit skutečnou hodnotu. Jedna komponenta pro každou plochu (dim-surfaces.ts).
import type { DraftItem, Vec2 } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import {
  dimMenuItems,
  draftDimEdit,
  openDimMenu,
  type DraftDimEdit,
} from '../interaction/tools/draft-edit/dim-edit.ts';
import { dimSurface, ownerKey } from '../interaction/tools/draft-edit/dim-surfaces.ts';

/** Kóta 2D, místo jejího textu na obrazovce a plocha; null = není kóta nebo plocha není otevřená. */
export function dimOnSurface(s: Session, d: DraftItem | undefined) {
  if (!d || d.shape.kind !== 'dim') return null;
  const surface = ownerKey(d.owner);
  const toScreen =
    dimSurface(surface) ?? (d.owner.kind === 'storey' ? (p: Vec2) => s.viewport.toScreen(p) : null);
  const e: DraftDimEdit | null = toScreen ? draftDimEdit(s, d.id) : null;
  return e && toScreen ? { e, at: toScreen(e.at), surface } : null;
}

const single = (s: Session) => {
  const [id] = s.selection.drafts;
  return s.selection.drafts.length === 1 && id ? s.model.drafts[id] : undefined;
};

export function DimActions({ s, surface }: { s: Session; surface: string }) {
  const k = dimOnSurface(s, single(s));
  if (!k || k.surface !== surface) return null;
  return (
    <button
      class="dim-actions"
      data-testid="dim-actions"
      title="Kóta: Změnit rozměr… / Přepsat text… / Vrátit skutečnou hodnotu"
      style={{ left: `${k.at.x + 34}px`, top: `${k.at.y - 30}px` }}
      onMouseDown={(ev) => ev.stopPropagation()}
      onClick={() => openDimMenu(s, k.e, k.at, k.surface)}
    >
      ⋯
    </button>
  );
}

/** Tytéž volby v panelu vlastností vybrané kóty. */
export function DimPanelActions({ s, d }: { s: Session; d: DraftItem }) {
  const k = dimOnSurface(s, d);
  if (!k) return null;
  return (
    <div class="row" data-testid="dim-panel-actions">
      {dimMenuItems(s, k.e, k.at, k.surface).map((i) => (
        <button
          key={i.label}
          disabled={!!i.disabled}
          title={i.disabled ? i.why : undefined}
          onClick={i.action}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}
