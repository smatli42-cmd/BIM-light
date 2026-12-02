// Profily madla a sloupku zábradlí (připomínka uživatele 2026-12-02: „výběr madel kovové, dřevěné a různé
// typy profilu; různé profily sloupku“; vzor Revit Rail Profile / Baluster Family, Archicad Profil madla).
// Profil = tvar průřezu + typické rozměry + materiál (klíč knihovny materiálů). Volba profilu příkazem
// railingType.setProfile nastaví tvar, rozměry i materiál najednou; rozměry jdou pak změnit zvlášť.

/** Profil madla: kovová trubka, jekl, plochá ocel, ovál; dřevěné kulaté a hranaté. */
export type RailProfile = 'round' | 'rect' | 'flat' | 'oval' | 'wood-round' | 'wood-rect';
/** Profil sloupku: jekl, trubka, plochá ocel, dřevěný hranol. */
export type PostProfile = 'rect-tube' | 'round-tube' | 'flat' | 'timber';

export interface ProfileInfo {
  readonly name: string;
  /** Kulatý / oválný průřez (jinak obdélník). */
  readonly round: boolean;
  /** Šířka a výška průřezu (mm); u sloupku šířka = podél trasy, výška = napříč. */
  readonly width: number;
  readonly depth: number;
  /** Materiál z knihovny materiálů. */
  readonly material: 'steel' | 'wood';
}

export const RAIL_PROFILES: Readonly<Record<RailProfile, ProfileInfo>> = {
  round: { name: 'kovová trubka Ø 42', round: true, width: 42, depth: 42, material: 'steel' },
  rect: { name: 'kovový jekl 40 × 40', round: false, width: 40, depth: 40, material: 'steel' },
  flat: { name: 'plochá ocel 60 × 12', round: false, width: 60, depth: 12, material: 'steel' },
  oval: { name: 'kovový ovál 60 × 40', round: true, width: 60, depth: 40, material: 'steel' },
  'wood-round': { name: 'dřevěné kulaté Ø 45', round: true, width: 45, depth: 45, material: 'wood' },
  'wood-rect': { name: 'dřevěné hranaté 60 × 40', round: false, width: 60, depth: 40, material: 'wood' },
};

export const POST_PROFILES: Readonly<Record<PostProfile, ProfileInfo>> = {
  'rect-tube': { name: 'jekl 40 × 40', round: false, width: 40, depth: 40, material: 'steel' },
  'round-tube': { name: 'trubka Ø 42', round: true, width: 42, depth: 42, material: 'steel' },
  flat: { name: 'plochá ocel 60 × 10', round: false, width: 60, depth: 10, material: 'steel' },
  timber: { name: 'dřevěný hranol 80 × 80', round: false, width: 80, depth: 80, material: 'wood' },
};

export const RAIL_PROFILE_KEYS = Object.keys(RAIL_PROFILES) as RailProfile[];
export const POST_PROFILE_KEYS = Object.keys(POST_PROFILES) as PostProfile[];

export const isRoundRail = (p: RailProfile): boolean => RAIL_PROFILES[p]?.round ?? false;
export const isRoundPost = (p: PostProfile): boolean => POST_PROFILES[p]?.round ?? false;
