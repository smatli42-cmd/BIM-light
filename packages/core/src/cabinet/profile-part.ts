// Profilový dílec skříně (atyp A3b, navrh-atyp-nabytek-2 kap. 4 CabinetProfilePart, kap. 5 A3 bod 4): lišta
// z profilu knihovny tažená po lomené dráze v lokální soustavě skříně, v rozích pokos (truhlářská praxe:
// lišta soklu nebo římsy kolem skříně). Průřez: x profilu = vpravo od směru dráhy (při dráze kolem skříně
// proti směru hodin ven), y nahoru; bod vložení profilu leží na dráze. IFC IfcFixedReferenceSweptAreaSolid.
// Uloženo zvlášť od desek (Cabinet.profileParts; desky mají kvádrovou logiku tahu a kót – Rozhodl Code 6).
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import { cabinetBox } from './frame.ts';
import type { PartPlane } from './part-path.ts';
import type { BoardRole, Cabinet } from './types.ts';

export interface CabinetProfilePart {
  /** Id v rámci skříně (p1, p2…). */
  readonly id: string;
  readonly name: string;
  /** Role pro materiál a dekor (výchozí sokl). */
  readonly role: BoardRole;
  /** Profil z knihovny projektu (profile.list). */
  readonly profileId: Id;
  /** Dráha v lokální soustavě skříně (aspoň dva body). */
  readonly path: readonly Vec3[];
  /** Vyboulení úseků dráhy (oblouky v rovině `plane`); chybí = lomená čára (part-path.ts). */
  readonly arcs?: readonly (number | null)[];
  /** Uzavřená dráha. */
  readonly closed?: boolean;
  /** Rovina dráhy: půdorys, čelo, levý / pravý bok; chybí = půdorys. */
  readonly plane?: PartPlane;
  /** Pracovní kresba dráhy v okně Editoru 2D (blok účelu Dráha lišty). */
  readonly pathBlockId?: Id;
  /** Natočení profilu kolem dráhy (°, proti směru hodin při pohledu po dráze); chybí = 0. */
  readonly roll?: number;
  /** Měřítko průřezu na začátku dráhy (kuželová noha: pata / vršek); chybí = stejný průřez. */
  readonly taper?: number;
  /** Průřez i konce vodorovné – šikmá noha stojí celou patou na podlaze a dosedne pod desku. */
  readonly level?: boolean;
  /** Noha ze šablony (AI): tvar dá typ předmětu, profil a dráha jen polohu a výšku. */
  readonly typeId?: Id;
  /** Jiný materiál než materiál role; chybí = podle role. */
  readonly materialId?: Id | null;
  /** Klíč dílce z generátoru stolu (table:leg:fl…, A4); chybí = ruční dílec. */
  readonly gen?: string;
  /** Ručně upravený vygenerovaný dílec (zámek, základ 16): přestavba stolu ho nepřepíše. */
  readonly locked?: boolean;
}

/** Strany skříně pro dráhu kolem skříně (zleva zezadu přes čelo doprava dozadu). */
export const PART_SIDES = ['left', 'front', 'right'] as const;
export type PartSide = (typeof PART_SIDES)[number];

export const PROFILE_PART_PREFIX = 'prof:';

/** Id tělesa / výběru profilového dílce `prof:<id>:<úsek>`. */
export const profilePartSolidId = (id: string, seg: number) => `${PROFILE_PART_PREFIX}${id}:${seg}`;

export const isProfilePartId = (id: string) => id.startsWith(PROFILE_PART_PREFIX);

/** Další volné id profilového dílce. */
export function nextProfilePartId(c: Cabinet): string {
  const used = new Set((c.profileParts ?? []).map((p) => p.id));
  let i = 1;
  while (used.has(`p${i}`)) i++;
  return `p${i}`;
}

/**
 * Dráha kolem skříně po stranách `sides` ve výšce z (od spodku skříně): po obalu dílců, levý bok zezadu
 * dopředu, čelo zleva doprava, pravý bok zepředu dozadu – profil je tak vně skříně. Strany musí navazovat.
 */
export function sidesPath(c: Cabinet, sides: readonly PartSide[], z: number): Vec3[] | null {
  const k = cabinetBox(c);
  const [x0, x1, y0, y1] = [k.x, k.x + k.dx, k.y, k.y + k.dy];
  const pick = PART_SIDES.filter((s) => sides.includes(s));
  if (!pick.length || (pick.includes('left') && pick.includes('right') && !pick.includes('front')))
    return null;
  const pts: Vec3[] = [];
  if (pick.includes('left')) pts.push({ x: x0, y: y1, z });
  if (pick.includes('left') || pick.includes('front')) pts.push({ x: x0, y: y0, z });
  if (pick.includes('front') || pick.includes('right')) pts.push({ x: x1, y: y0, z });
  if (pick.includes('right')) pts.push({ x: x1, y: y1, z });
  // Jen čelo: dva body; jen bok: dva body toho boku.
  return pts.length >= 2 ? pts : null;
}
