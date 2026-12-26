// Kontroly podhledu (návrh podhledů, kap. 4): jen upozorní. Nízko (vyhláška 146/2024 Sb.: nejnižší místo obytné
// místnosti 2 200 mm, pod 2 500 mm nejvýš polovina plochy), podhled pod nadpražím otvoru, málo místa na rošt.
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import type { CeilingSolved } from './solve.ts';
import { roomHeights } from './zones.ts';
import type { Wall } from '../wall/types.ts';

/** Výchozí meze (mm, podíl plochy). Podle předpisu, od roku 2027 se mění. */
export const CEILING_LIMITS = { lowest: 2200, comfort: 2500, lowShare: 0.5 } as const;

export type CeilingCheckKind = 'low' | 'opening' | 'grid' | 'noShape';

export interface CeilingIssue {
  readonly kind: CeilingCheckKind;
  readonly ceilingId: Id;
  readonly title: string;
  readonly message: string;
}

const mm = (v: number) =>
  Math.round(v)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, ' ');

/** Podíl plochy místnosti se světlou výškou pod mezí pohodlí (0–1). */
export function lowShare(m: Model, s: CeilingSolved): number {
  if (!s.room) return 0;
  const { zones } = roomHeights(m, s.room);
  const total = zones.reduce((a, z) => a + polygonsArea(z.polygons), 0);
  const low = zones
    .filter((z) => z.height < CEILING_LIMITS.comfort)
    .reduce((a, z) => a + polygonsArea(z.polygons), 0);
  return total > 0 ? low / total : 0;
}

/** Otvor ústí pod podhled: jeho půdorys sahá přes líc stěny do plochy podhledu. */
const NEAR = 20;
const opensUnder = (m: Model, w: Wall, o: Opening, s: CeilingSolved) =>
  polygonsArea(intersectPolys(planePolygon(openingFootprint(m, o, w, NEAR)), s.plan)) > 1;

/** Nejvyšší nadpraží otvoru u podhledu nad jeho spodním lícem (mm), nebo null. */
function openingAbove(m: Model, s: CeilingSolved): number | null {
  const room = s.room;
  if (!room) return null;
  const heads = boundingWalls(m, room.storeyId, room.status, room.variant).flatMap((w) =>
    Object.values(m.openings)
      .filter((o) => o.hostId === w.id && o.kind === 'through' && opensUnder(m, w, o, s))
      .map((o) => openingLevels(m, o, w).top),
  );
  const head = Math.max(-Infinity, ...heads);
  return head > s.bottom + 0.5 ? head : null;
}

export function ceilingIssues(m: Model, s: CeilingSolved): CeilingIssue[] {
  const ceilingId = s.ceiling.id;
  const issue = (kind: CeilingCheckKind, title: string, message: string): CeilingIssue => ({
    kind,
    ceilingId,
    title,
    message,
  });
  if (!s.regions.length)
    return [issue('noShape', 'Bez obrysu', 'Místnost není uzavřená, podhled v ní nemá plochu.')];
  const clear = s.bottom - s.floor;
  const share = lowShare(m, s);
  const out: CeilingIssue[] = [];
  if (clear < CEILING_LIMITS.lowest)
    out.push(
      issue(
        'low',
        'Nízko',
        `Nejnižší místo má ${mm(clear)} mm. V obytné místnosti je mez ${mm(CEILING_LIMITS.lowest)} mm.`,
      ),
    );
  else if (share > CEILING_LIMITS.lowShare)
    out.push(
      issue(
        'low',
        'Nízko',
        `Pod ${mm(CEILING_LIMITS.comfort)} mm je ${Math.round(share * 100)} % místnosti, dovolená je polovina.`,
      ),
    );
  const head = openingAbove(m, s);
  if (head !== null)
    out.push(
      issue(
        'opening',
        'Okno',
        `Podhled u okna je níž než nadpraží (${mm(head - s.floor)} mm). Podhled zvedněte.`,
      ),
    );
  const drop = s.structure - s.bottom;
  if (drop < s.type.minDrop)
    out.push(
      issue(
        'grid',
        'Rošt',
        `Pod stropem zbývá ${mm(drop)} mm, rošt s deskou potřebuje aspoň ${mm(s.type.minDrop)} mm.`,
      ),
    );
  return out;
}
