// Dráha profilového dílce v okně Editoru 2D (atyp A3b, STAV-nabytek-atyp A3b Rozhodl Code 11): kresba dráhy
// je blok účelu Dráha lišty (mm roviny dráhy, x doprava, y nahoru v pohledu na rovinu). Čáry, oblouky
// a křivky (mimo role Pomocná) se spojí do jednoho řetězu (konce do 0,1 mm, jako Spojit) – otevřeného nebo
// uzavřeného. Blok je jen pracovní kresba – data nese profilový dílec (path + arcs).
import { joinShapes } from '../drafting/ops/join.ts';
import { DRAFT_JOIN_TOL } from '../drafting/ops/curve.ts';
import type { DraftItem, DraftPath, DraftShape } from '../drafting/types.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { outlineShapes, pointText, type ProfileIssue } from '../profile/from-drafts.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import type { BentBoard } from './bent-board.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import type { Cabinet } from './types.ts';

export type PathResult =
  | { readonly ok: true; readonly path: DraftPath }
  | { readonly ok: false; readonly issues: readonly ProfileIssue[] };

/** Skříň a profilový dílec, jehož dráha se kreslí v bloku; null = blok není dráha lišty skříně. */
export function pathBlockOwner(m: Model, blockId: Id): { cabinet: Cabinet; part: CabinetProfilePart } | null {
  if (m.blocks?.[blockId]?.purpose !== 'profilePath') return null;
  for (const c of Object.values(m.cabinets ?? {})) {
    const part = c.profileParts?.find((x) => x.pathBlockId === blockId);
    if (part) return { cabinet: c, part };
  }
  return null;
}

/** Skříň a ohýbaná deska (A3d), jejíž dráha se kreslí v bloku; null = blok není dráha ohýbané desky. */
export function bentBlockOwner(m: Model, blockId: Id): { cabinet: Cabinet; board: BentBoard } | null {
  if (m.blocks?.[blockId]?.purpose !== 'profilePath') return null;
  for (const c of Object.values(m.cabinets ?? {})) {
    const board = c.bentBoards?.find((x) => x.pathBlockId === blockId);
    if (board) return { cabinet: c, board };
  }
  return null;
}

/** Počet profilových dílců, ohýbaných desek a lamel (skříní i typů skříní), které blok dráhy sdílí. */
export function pathBlockUses(m: Model, blockId: Id): number {
  const bodies = [
    ...Object.values(m.cabinets ?? {}),
    ...Object.values(m.cabinetTypes ?? {}).map((t) => t.body),
  ];
  return bodies.reduce(
    (n, c) =>
      n +
      (c.profileParts ?? []).filter((x) => x.pathBlockId === blockId).length +
      (c.bentBoards ?? []).filter((x) => x.pathBlockId === blockId).length +
      (c.slatClads ?? []).filter((x) => x.host.kind === 'path' && x.host.pathBlockId === blockId).length,
    0,
  );
}

/** Tvar jako dráha (čára, oblouk, křivka); kružnice = uzavřená ze dvou půlkruhů. */
function asPath(s: DraftShape): DraftPath | null {
  if (s.kind === 'line') return { points: [s.a, s.b], bulges: [0], closed: false };
  if (s.kind === 'polyline') return s.path;
  if (s.kind === 'circle')
    return {
      points: [
        { x: s.center.x + s.radius, y: s.center.y },
        { x: s.center.x - s.radius, y: s.center.y },
      ],
      bulges: [1, 1],
      closed: true,
    };
  if (s.kind === 'arc') {
    const at = (a: number) => ({
      x: s.center.x + s.radius * Math.cos(a),
      y: s.center.y + s.radius * Math.sin(a),
    });
    let sweep = s.end - s.start;
    if (sweep <= 0) sweep += 2 * Math.PI;
    return { points: [at(s.start), at(s.end)], bulges: [Math.tan(sweep / 4)], closed: false };
  }
  return null;
}

/** Křivka s konci do 0,1 mm = uzavřená. */
function closeIfEnds(p: DraftPath): DraftPath {
  const pts = p.points;
  if (p.closed || pts.length < 3 || dist(pts[0] as Vec2, pts.at(-1) as Vec2) > DRAFT_JOIN_TOL) return p;
  return { points: pts.slice(0, -1), bulges: p.bulges.slice(0, pts.length - 1), closed: true };
}

/** Dráha z položek kresby bloku: jeden řetěz tvarů, nebo seznam chyb s místem. */
export function pathFromDrafts(items: readonly DraftItem[]): PathResult {
  const shapes = outlineShapes(items);
  if (!shapes.length)
    return {
      ok: false,
      issues: [{ message: 'Dráha lišty není nakreslená – nakresli ji čarami, obloukem nebo křivkou' }],
    };
  const groups = shapes.length > 1 ? joinShapes(shapes) : [];
  const joined = groups.length === 1 && groups[0]?.items.length === shapes.length ? groups[0].shape : null;
  const one = shapes.length === 1 ? (shapes[0] as DraftShape) : joined;
  const path = one && asPath(one);
  if (!path) {
    const at = (asPath(shapes[1] ?? (shapes[0] as DraftShape))?.points[0] ?? undefined) as Vec2 | undefined;
    return {
      ok: false,
      issues: [
        {
          message:
            shapes.length === 1
              ? 'Dráha lišty musí být čára, oblouk, křivka nebo kružnice'
              : `Dráha lišty musí být jeden navazující tah – tvar u ${at ? pointText(at) : '?'} nenavazuje`,
          ...(at && { at }),
        },
      ],
    };
  }
  return { ok: true, path: closeIfEnds(path) };
}

/** Živá kontrola dráhy z kresby bloku dráhy lišty; null = blok není dráha lišty. */
export function pathBlockCheck(m: Model, blockId: Id): PathResult | null {
  if (m.blocks?.[blockId]?.purpose !== 'profilePath') return null;
  return pathFromDrafts(paperDrafts(m, 'block', blockId));
}
