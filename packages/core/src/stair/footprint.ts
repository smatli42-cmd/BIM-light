// Stopa schodiště (navrh-schodiste-2 část 2.3, 2.6; rozhodnutí C1): uspořádaná řada zón od nástupu k výstupu.
// Zóna stupňů (rameno) má levý a pravý okraj ve směru výstupu, zóna podesty mnohoúhelník nebo „sama“
// (plocha mezi sousedními rameny). Stopa je uložený záměr a je pevná – dělení stupňů se jí přizpůsobuje,
// nic se samo neposouvá. Špendlíky: počet výšek v zóně, výška podesty; výjimka stupně (úroveň, hrana).
import { cross, dist, dot, mid, norm, sub, type Vec2 } from '../geometry/index.ts';
import { arcEnd, arcError, arcPolyline, arcTangent, type StairFlightArc } from './arc-zone.ts';

export type { StairFlightArc } from './arc-zone.ts';

/** Zóna stupňů: okraje od první k poslední podstupnici; `risers` = špendlík počtu výšek (null = dopočítat). */
export interface StairFlightZone {
  readonly kind: 'flight';
  readonly left: readonly Vec2[];
  readonly right: readonly Vec2[];
  readonly risers: number | null;
  /** Okraje jsou soustředné oblouky (točité, vřetenové – K4); chybí / null = lomené čáry. */
  readonly arc?: StairFlightArc | null;
}

/** Zóna podesty: obrys, nebo `auto` = plocha mezi rameny; `level` = špendlík výšky nad nástupem (mm). */
export interface StairLandingZone {
  readonly kind: 'landing';
  readonly outline: readonly Vec2[] | 'auto';
  readonly level: number | null;
}

export type StairZone = StairFlightZone | StairLandingZone;

/** Poloha výstupní čáry: podle normy, nebo odsazení od okraje / osy (mm; od osy kladně doleva). */
export type StairWalkline = 'norm' | { readonly from: 'left' | 'right' | 'axis'; readonly offset: number };

/** Pravidla dělení stupňů (navrh-schodiste-2 část 2.4, doplněk E7). */
export interface StairDivision {
  /** Počet výšek celkem; `auto` = nejmenší, při kterém h ≤ max. výška stupně typu. */
  readonly risers: number | 'auto';
  /** Šířka stupně b (mm); `fit` = stupně vyplní zónu přesně (b = délka zóny / počet stupnic). */
  readonly going: number | 'fit';
  /** Napojení nahoře: `below` = poslední výška končí na hraně stropu, `flush` = výstupní stupeň v úrovni podlahy. */
  readonly top: 'below' | 'flush';
  readonly walkline: StairWalkline;
}

export const STAIR_TOPS = ['below', 'flush'] as const;

export const DEFAULT_DIVISION: StairDivision = {
  risers: 'auto',
  going: 'fit',
  top: 'below',
  walkline: 'norm',
};

/**
 * Výjimka stupně (klíč = číslo výšky od nástupu): úroveň nášlapu nad nástupem, připíchnutá přední hrana
 * a vlastní obrys stupnice (atyp, K3 – rozšířený nástupní stupeň, tvar z 2D kresby). Pole obrysu jsou volitelná
 * (starší projekty je nemají, SCHEMA_VERSION beze změny).
 */
export interface StairStepOverride {
  readonly level: number | null;
  readonly riserLine: readonly [Vec2, Vec2] | null;
  /** Vlastní obrys stupnice v půdorysu (mm, proti směru hodin); chybí / null = obrys z kostry. */
  readonly outline?: readonly Vec2[] | null;
  /** Zámek (základ 16): true = obrys zůstane, kde je nakreslený; false = jde se stupněm (vztažený k `anchor`). */
  readonly locked?: boolean;
  /** Přední hrana stupně v době zadání obrysu (obrys bez zámku se k ní vztahuje). */
  readonly anchor?: readonly [Vec2, Vec2] | null;
  /** Původ obrysu: id položky 2D kresby (jen informace – obrys je kopie, kresbu jde smazat). */
  readonly shapeId?: string | null;
}

/** Odkud je stopa: z čáry se šířkou (rychlé vytvoření, `stair.update` ji vytvoří znovu), nebo po zónách. */
export type StairFootprintFrom = 'line' | 'zones';

const MIN_EDGE = 1;

const polyLen = (p: readonly Vec2[]) => p.slice(1).reduce((s, q, i) => s + dist(p[i] as Vec2, q), 0);

/** Rameno s jedinou výškou bez stupnice: okraje nulové délky, směr výstupu je kolmo k hraně. */
export const isRiserOnly = (z: StairFlightZone): boolean =>
  z.left.length === 2 && z.right.length === 2 && polyLen(z.left) < MIN_EDGE && polyLen(z.right) < MIN_EDGE;

/** Je zóna rameno po oblouku (K4)? */
export const isArcFlight = (z: StairFlightZone): z is StairFlightZone & { arc: StairFlightArc } => !!z.arc;

/** Okraj zóny jako lomená čára (oblouk rozložený na krátké úsečky). */
export function zoneSide(z: StairFlightZone, side: 'left' | 'right'): readonly Vec2[] {
  const p = side === 'left' ? z.left : z.right;
  return isArcFlight(z) ? arcPolyline(z.arc.center, p[0] as Vec2, z.arc.sweep) : p;
}

/** Směr výstupu na začátku ramene. */
export function flightDir(z: StairFlightZone): Vec2 {
  if (isArcFlight(z)) return arcTangent(z.arc, mid(z.left[0] as Vec2, z.right[0] as Vec2));
  if (!isRiserOnly(z)) return norm(sub(z.left[1] as Vec2, z.left[0] as Vec2));
  const e = sub(z.left[0] as Vec2, z.right[0] as Vec2);
  return norm({ x: e.y, y: -e.x });
}

/** Je zóna přímé rameno (dva rovnoběžné přímé okraje stejného směru)? */
export function isStraightFlight(z: StairFlightZone): boolean {
  if (isArcFlight(z)) return false;
  if (z.left.length !== 2 || z.right.length !== 2) return false;
  if (isRiserOnly(z)) return true;
  const dl = norm(sub(z.left[1] as Vec2, z.left[0] as Vec2));
  const dr = norm(sub(z.right[1] as Vec2, z.right[0] as Vec2));
  return Math.abs(cross(dl, dr)) < 1e-4 && dot(dl, dr) > 0;
}

/** Zóny stupňů v pořadí (s indexem zóny ve stopě). */
export const flightZones = (zones: readonly StairZone[]): { zone: number; z: StairFlightZone }[] =>
  zones.flatMap((z, zone) => (z.kind === 'flight' ? [{ zone, z }] : []));

/** Chyba tvaru stopy (geometrie, ne norma), nebo null. */
export function footprintError(zones: readonly StairZone[]): string | null {
  if (!zones.some((z) => z.kind === 'flight')) return 'Stopa schodiště potřebuje aspoň jednu zónu stupňů';
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i] as StairZone;
    const name = `Zóna ${i + 1}`;
    if (z.kind === 'landing') {
      if (z.outline !== 'auto' && z.outline.length < 3)
        return `${name}: obrys podesty potřebuje aspoň 3 body`;
      if (z.outline === 'auto' && (zones[i - 1]?.kind !== 'flight' || zones[i + 1]?.kind !== 'flight'))
        return `${name}: podesta „auto“ musí ležet mezi dvěma rameny – jinak zadejte obrys`;
      continue;
    }
    if (z.left.length < 2 || z.right.length < 2) return `${name}: okraj ramene potřebuje aspoň 2 body`;
    if (dist(z.left[0] as Vec2, z.right[0] as Vec2) < MIN_EDGE) return `${name}: rameno má nulovou šířku`;
    if (z.risers !== null && (!Number.isInteger(z.risers) || z.risers < 1))
      return `${name}: počet výšek musí být celé číslo od 1`;
    if (isArcFlight(z)) {
      const e = arcError(z.arc, z.left[0] as Vec2, z.right[0] as Vec2);
      if (e) return `${name}: ${e}`;
      continue;
    }
    if (isRiserOnly(z)) continue;
    if (polyLen(z.left) < MIN_EDGE || polyLen(z.right) < MIN_EDGE)
      return `${name}: okraj ramene má nulovou délku`;
    // Levý okraj musí být vlevo ve směru výstupu (u zabíhavé zóny okraje s libovolným počtem lomů, K1c).
    if (cross(flightDir(z), sub(z.left[0] as Vec2, z.right[0] as Vec2)) <= 0)
      return `${name}: levý a pravý okraj jsou prohozené (levý je vlevo ve směru výstupu)`;
    if (!isStraightFlight(z) && z.left.length === 2 && z.right.length === 2)
      return `${name}: okraje ramene bez lomu musí být rovnoběžné (přímé rameno)`;
  }
  return null;
}

/** Kopie zón s čistými body (z parametrů příkazu). */
export const cloneZones = (zones: readonly StairZone[]): StairZone[] =>
  zones.map((z) =>
    z.kind === 'flight'
      ? z.arc
        ? arcZone(z.arc, pt(z.left[0] as Vec2), pt(z.right[0] as Vec2), z.risers ?? null)
        : { kind: 'flight', left: z.left.map(pt), right: z.right.map(pt), risers: z.risers ?? null }
      : {
          kind: 'landing',
          outline: z.outline === 'auto' ? 'auto' : z.outline.map(pt),
          level: z.level ?? null,
        },
  );

const pt = (p: Vec2): Vec2 => ({ x: p.x, y: p.y });

/** Zóna po oblouku ze začátků okrajů; konce se dopočítají (začátek otočený o středový úhel). */
export function arcZone(
  arc: StairFlightArc,
  left0: Vec2,
  right0: Vec2,
  risers: number | null,
): StairFlightZone {
  const a = { center: pt(arc.center), sweep: arc.sweep };
  return {
    kind: 'flight',
    left: [left0, arcEnd(a, left0)],
    right: [right0, arcEnd(a, right0)],
    risers,
    arc: a,
  };
}

/** Stopa přenesená zobrazením f; `flip` = zrcadlení (prohodí levý a pravý okraj, otočí obrys podesty). */
export function mapZones(zones: readonly StairZone[], f: (p: Vec2) => Vec2, flip = false): StairZone[] {
  return zones.map((z) => {
    if (z.kind === 'landing')
      return z.outline === 'auto'
        ? z
        : { ...z, outline: flip ? z.outline.map(f).reverse() : z.outline.map(f) };
    if (isArcFlight(z)) {
      // Střed jde se zónou, zrcadlení obrátí směr otáčení; konce se dopočítají znovu.
      const arc = { center: f(z.arc.center), sweep: flip ? -z.arc.sweep : z.arc.sweep };
      const [l0, r0] = [f(z.left[0] as Vec2), f(z.right[0] as Vec2)];
      return flip ? arcZone(arc, r0, l0, z.risers) : arcZone(arc, l0, r0, z.risers);
    }
    const left = z.left.map(f);
    const right = z.right.map(f);
    return flip ? { ...z, left: right, right: left } : { ...z, left, right };
  });
}
