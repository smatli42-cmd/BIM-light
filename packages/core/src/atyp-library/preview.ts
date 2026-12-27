// Náhled položky knihovny nábytku na dlaždici (maketa docs/maketa-moje-atypy.md bod 1 a 4: 3D / Pohled, „udělá se
// sám z modelu“): kusy jako kvádry v soustavě prvního kusu (x po čele, y hloubka, z výška) a u skříně
// s přihrádkami jejich obdélníky a příčky pohledu zepředu. Kreslí aplikace (SVG), jádro dá jen čísla v mm.
import { cabinetFrame, cabinetBox, toLocal, boxOutline } from '../cabinet/frame.ts';
import { ROLE_DEFAULTS } from '../cabinet/roles.ts';
import { layoutSpaces } from '../cabinet/spaces.ts';
import { clippedBoards } from '../cabinet/parts.ts';
import { cabinetSolids } from '../cabinet/solids.ts';
import type { Cabinet, CabinetSpace } from '../cabinet/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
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
  /** Kus seříznutý šikminou: viditelné plochy dílců (v soustavě prvního kusu) odzadu dopředu místo kvádru. */
  readonly faces?: readonly PreviewFace[];
}

export interface PreviewFace {
  readonly kind: 'front' | 'side' | 'top';
  readonly points: readonly Vec3[];
}

const NO_STOREYS = { storeys: {} } as unknown as Model;

/** Kam se plocha dílce dívá v náhledu (zepředu, zprava, shora); odvrácená = null. */
function facing(p: readonly Vec3[]): PreviewFace['kind'] | null {
  const n = { x: 0, y: 0, z: 0 };
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length] as Vec3;
    n.x += (q.y - r.y) * (q.z + r.z);
    n.y += (q.z - r.z) * (q.x + r.x);
    n.z += (q.x - r.x) * (q.y + r.y);
  });
  const l = Math.hypot(n.x, n.y, n.z) || 1;
  if (n.z / l > 0.3) return 'top';
  if (n.y / l < -0.3) return 'front';
  return n.x / l > 0.3 ? 'side' : null;
}

/** Plochy kusu, který v projektu stojí pod šikminou; undefined = nic ho neřeže. */
function slopedFaces(m: Model, first: Cabinet, id: Id): PreviewFace[] | undefined {
  const c = m.cabinets?.[id];
  const base = m.cabinets?.[first.id];
  const solids = c ? cabinetSolids(m, c) : [];
  if (!c || !base || !clippedBoards(m, c).size) return undefined;
  const f = cabinetFrame(m, base);
  const boards = new Set([...c.boards.map((b) => b.id), 'cover']);
  const depth = (x: PreviewFace) => Math.max(...x.points.map((p) => p.y));
  return solids
    .filter((s) => boards.has(s.boardId))
    .flatMap((s) => s.faces)
    .flatMap((face): PreviewFace[] => {
      const points = face.map((p) => ({ ...toLocal(f, p), z: p.z - f.z0 + base.elevation }));
      const kind = facing(points);
      return kind ? [{ kind, points }] : [];
    })
    .sort((a, b) => depth(b) - depth(a));
}

/**
 * Kusy položky pro náhled; seřazené odzadu dopředu a zdola nahoru (pořadí kreslení). `m` = projekt, ve kterém kusy
 * stojí (okno Uložit do knihovny): kus pod šikminou se ukáže seříznutý.
 */
export function atypEntryPreview(e: AtypEntry, m?: Model): PreviewPiece[] {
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
    const faces = m && slopedFaces(m, first, c.id);
    return {
      ...(faces && { faces }),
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
