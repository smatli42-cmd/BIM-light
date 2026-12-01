// Schodiště v projektu (S1): prázdné seznamy v novém projektu a migrace 67 → 68. Typ a sady pravidel se
// z knihovny zkopírují až s prvním schodištěm (library.ts), starší projekty se jinak nemění.
import { DEFAULT_STAIR_PARTS } from './library.ts';

type Obj = Record<string, unknown>;

/** Doplní prázdné seznamy schodišť, typů a sad pravidel (co projekt má, zůstane). */
export const withStairs = <T extends Obj>(data: T): T => ({
  ...data,
  stairs: data['stairs'] ?? {},
  stairTypes: data['stairTypes'] ?? {},
  stairRules: data['stairRules'] ?? {},
});

/** Migrace 67 → 68: schodiště (prázdné seznamy). */
export const projectV67toV68 = (data: Obj): Obj => withStairs(data);

const mapRec = (rec: unknown, f: (o: Obj) => Obj): Record<string, Obj> =>
  Object.fromEntries(Object.entries((rec ?? {}) as Record<string, Obj>).map(([k, v]) => [k, f(v)]));

/**
 * Migrace 68 → 69 (cílový vzor uživatele – venkovní ocelové schodiště): typ dostane nášlapy, schodnice
 * a druh podesty (výchozí = monolit jako dosud), schodiště podpory a patku (žádné). Vzhled se nezmění.
 */
export const projectV68toV69 = (data: Obj): Obj => ({
  ...data,
  stairTypes: mapRec(data['stairTypes'], (t) => ({ ...DEFAULT_STAIR_PARTS, ...t })),
  stairs: mapRec(data['stairs'], (s) => ({ supports: [], startFooting: null, ...s })),
});
