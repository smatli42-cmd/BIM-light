// Náhled položky knihovny nábytku na dlaždici (maketa docs/maketa-moje-atypy.md bod 1 a 4: 3D / Pohled, „udělá se
// sám z modelu“): kusy jako kvádry v soustavě prvního kusu (x po čele, y hloubka, z výška) a u skříně
// s přihrádkami jejich obdélníky a příčky pohledu zepředu. Kreslí aplikace (SVG), jádro dá jen čísla v mm.
import { cabinetFrame, cabinetBox, toLocal, boxOutline } from '../cabinet/frame.ts';
import { ROLE_DEFAULTS } from '../cabinet/roles.ts';
import { layoutSpaces } from '../cabinet/spaces.ts';
import type { CabinetSpace } from '../cabinet/types.ts';
import type { GridRect } from '../panel-grid/types.ts';
import type { Model } from '../model/types.ts';
import { entryPieces } from './summary.ts';
import type { AtypEntry } from './types.ts';

export interface PreviewPiece {
  /** Levý přední dolní roh a rozměry (mm) v soustavě prvního kusu. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly h: number;
  /** Přihrádky a příčky čela (x, z od levého dolního rohu kusu); prázdné = celé čelo jako jedna plocha. */
  readonly spaces: readonly { readonly rect: GridRect; readonly panel: CabinetSpace }[];
  readonly bars: readonly GridRect[];
}

const NO_STOREYS = { storeys: {} } as unknown as Model;

/** Kusy položky pro náhled; seřazené odzadu dopředu a zdola nahoru (pořadí kreslení). */
export function atypEntryPreview(e: AtypEntry): PreviewPiece[] {
  const pieces = entryPieces(e);
  const first = pieces[0];
  if (!first) return [];
  const f = cabinetFrame(NO_STOREYS, first);
  const out = pieces.map((c): PreviewPiece => {
    const b = cabinetBox(c);
    const pts = boxOutline(cabinetFrame(NO_STOREYS, c), b).map((p) => toLocal(f, p));
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const lay =
      c.corpus && c.spaces
        ? layoutSpaces(c.corpus, c.spaces, (r) => ROLE_DEFAULTS[r].thickness)
        : { panels: [], bars: [] };
    return {
      x: Math.min(...xs),
      y: Math.min(...ys),
      z: c.elevation + b.z,
      w: Math.max(...xs) - Math.min(...xs),
      d: Math.max(...ys) - Math.min(...ys),
      h: b.dz,
      spaces: lay.panels.map((p) => ({ rect: p.rect, panel: p.panel })),
      bars: lay.bars.map((r) => r.rect),
    };
  });
  return out.sort((a, b) => b.y + b.d - (a.y + a.d) || a.z - b.z);
}
