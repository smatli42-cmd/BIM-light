// Kontroly podhledu (návrh podhledů, kap. 4): jen upozorní. Nízko (vyhláška 146/2024 Sb.: nejnižší místo obytné
// místnosti 2 200 mm, pod 2 500 mm nejvýš polovina plochy), podhled pod nadpražím otvoru, málo místa na rošt.
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { boundingWalls } from '../room/bounding.ts';
import type { CeilingSolved, SolvedLevel } from './solve.ts';
import { roomHeights } from './zones.ts';
import type { Wall } from '../wall/types.ts';

/** Výchozí meze (mm, podíl plochy). Podle předpisu, od roku 2027 se mění. */
export const CEILING_LIMITS = { lowest: 2200, comfort: 2500, lowShare: 0.5 } as const;

export type CeilingCheckKind = 'low' | 'opening' | 'grid' | 'covered' | 'noShape';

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

/** Otvor ústí pod úroveň: jeho půdorys sahá přes líc stěny do její plochy. */
const NEAR = 20;
const opensUnder = (m: Model, w: Wall, o: Opening, l: SolvedLevel) =>
  polygonsArea(intersectPolys(planePolygon(openingFootprint(m, o, w, NEAR)), l.plan)) > 1;

/** Nejvyšší nadpraží otvoru, před kterým je podhled níž (mm nad ±0,000), nebo null. */
function openingAbove(m: Model, s: CeilingSolved): number | null {
  const room = s.room;
  if (!room) return null;
  const heads = boundingWalls(m, room.storeyId, room.status, room.variant).flatMap((w) =>
    Object.values(m.openings)
      .filter((o) => o.hostId === w.id && o.kind === 'through')
      .flatMap((o) => {
        const { top } = openingLevels(m, o, w);
        return s.levels.some((l) => top > l.bottom + 0.5 && opensUnder(m, w, o, l)) ? [top] : [];
      }),
  );
  return heads.length ? Math.max(...heads) : null;
}

/** Úroveň, které k stropu zbývá nejméně místa na rošt; null = vejdou se všechny. */
const tightest = (s: CeilingSolved): SolvedLevel | undefined =>
  s.levels
    .filter((l) => l.plan.length && s.structure - l.bottom < l.type.minDrop - 0.5)
    .sort((a, b) => b.bottom - a.bottom)[0];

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
  const clear = Math.min(...s.regions.map((r) => r.bottom)) - s.floor;
  const many = s.levels.length > 1;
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
  const tight = tightest(s);
  if (tight)
    out.push(
      issue(
        'grid',
        'Rošt',
        `${many ? `${tight.name}: pod` : 'Pod'} stropem zbývá ${mm(s.structure - tight.bottom)} mm, rošt s deskou potřebuje aspoň ${mm(tight.type.minDrop)} mm.`,
      ),
    );
  // Úroveň bez plochy se hlásí a nemaže (pravidlo 5): změna stěn nebo vyšší pořadí ji mohly celou zakrýt.
  const covered = s.levels.filter((l) => l.level && !l.plan.length).map((l) => l.name);
  if (covered.length)
    out.push(
      issue(
        'covered',
        'Úroveň',
        covered.length > 1
          ? `${covered.join(', ')}: v podhledu nemají žádnou plochu. Posuňte je, nebo smažte.`
          : `${covered.join('')}: v podhledu nemá žádnou plochu. Posuňte ji, nebo smažte.`,
      ),
    );
  return out;
}
