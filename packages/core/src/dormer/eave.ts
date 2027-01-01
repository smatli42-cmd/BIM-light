// Dutý bedněný okap vikýře (docs/navrh-podkrovi-detaily.md 3): výšky okapu z nastavení a upozornění, když podhled
// klesne pod horní hranu okna v čele. Tvar počítá roof-overhang/hollow.ts ze střechy vikýře.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import { hollowEave, hollowLevels, hollowTooLow, minHollowHeight } from '../roof-overhang/hollow.ts';
import type { Roof } from '../roof/types.ts';
import { dormerPart } from './generate.ts';
import type { DormerGeometry } from './geometry.ts';
import { dormerParts } from './parts.ts';
import type { Dormer } from './types.ts';

const IDS = { front: '', cheekA: '', cheekB: '', roof: '', hole: '' } as const;

/** Proč zadaná výška čela okapu nejde; null = jde (nebo vikýř dutý okap nemá). */
export function dormerEaveProblem(m: Model, main: Roof, d: Dormer, g: DormerGeometry): string | null {
  const s = d.settings;
  if (s.eave !== 'hollow') return null;
  const min = minHollowHeight(m, dormerParts(main, d, g, IDS).roof, s.eaveBoard);
  return s.eaveHeight < min ? hollowTooLow(min) : null;
}

export interface DormerEaveInfo {
  /** Horní hrana čela, spodek podhledu (absolutně, mm) a nejmenší výška čela. */
  readonly top: number;
  readonly bottom: number;
  readonly min: number;
  /** Okna v čele, jejichž horní hrana je nad spodkem podhledu. */
  readonly behind: readonly Id[];
  readonly warning: string | null;
}

/** Spočítaný okap vikýře (i z typu střechy); null = okap není dutý. */
export function dormerEaveInfo(m: Model, d: Dormer): DormerEaveInfo | null {
  const roof = dormerPart(m, d, 'roof');
  if (roof?.category !== 'roof') return null;
  const h = hollowEave(m, roof);
  const v = h && hollowLevels(m, roof, h, 0);
  if (!h || !v) return null;
  const front = dormerPart(m, d, 'front');
  const windows =
    front?.category === 'wall' ? Object.values(m.openings).filter((o) => o.hostId === front.id) : [];
  const low = windows
    .map((o) => ({
      id: o.id,
      over: front?.category === 'wall' ? openingLevels(m, o, front).top - v.bottom : 0,
    }))
    .filter((x) => x.over > 0.5);
  const over = Math.round(Math.max(0, ...low.map((x) => x.over)));
  return {
    top: v.top,
    bottom: v.bottom,
    min: minHollowHeight(m, roof, h.thickness),
    behind: low.map((x) => x.id),
    warning: low.length ? `Podhled okapu je ${over} mm pod horní hranou okna v čele vikýře` : null,
  };
}
