// Schodiště v projektu (S1): prázdné seznamy v novém projektu a migrace 67 → 68. Typ a sady pravidel se
// z knihovny zkopírují až s prvním schodištěm (library.ts), starší projekty se jinak nemění.
import type { Model } from '../model/types.ts';
import { lineFootprint, type StairLine } from './footprint-from-line.ts';
import { DEFAULT_DIVISION } from './footprint.ts';
import { DEFAULT_STAIR_PARTS, EXISTING_STAIR_RULES, EXISTING_STAIR_RULES_ID } from './library.ts';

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

/**
 * Migrace 72 → 73 (připomínka uživatele 2026-12-02 – čtyři konstrukce): typ „desky stupňů na schodnicích“ se
 * středovou schodnicí je schodnicové (carriage), s bočními zůstává stringers; schodiště bez stěny konzol.
 */
export const projectV72toV73 = (data: Obj): Obj => ({
  ...data,
  stairTypes: mapRec(data['stairTypes'], (t) => {
    const center = (t['stringers'] as Obj | undefined)?.['layout'] === 'center';
    return t['structure'] === 'stringers' && center ? { ...t, structure: 'carriage' } : t;
  }),
  stairs: mapRec(data['stairs'], (s) => ({ wallId: null, ...s })),
});

/**
 * Migrace 73 → 74 (S4a zabíhavé stupně): schodiště dostane metodu vyrovnání (úměrnosti), sada pravidel
 * nejmenší šířku zabíhavého stupně 130 mm (ČSN 73 4130 – k ověření). Dosavadní schodiště se nezmění
 * (zabíhavý lom se dřív kreslil jako podesta – teď se z něj stanou zabíhavé stupně, jak uživatel zadal).
 */
export const projectV73toV74 = (data: Obj): Obj => ({
  ...data,
  stairs: mapRec(data['stairs'], (s) => ({ winderMethod: 'proportional', ...s })),
  stairRules: mapRec(data['stairRules'], (r) => ({ winderMin: 130, ...r })),
});

/**
 * Migrace 74 → 75 (nové pojetí schodišť, etapa K1a): schodiště dostane stopu ze zón spočítanou z dosavadní
 * čáry (stejný výpočet jako dosud – kresba se nemění), výchozí pravidla dělení a prázdné výjimky stupňů;
 * projekt se schodišti dostane sadu pravidel „Stávající schodiště“, která nic nehlásí. Schodiště, které
 * nešlo spočítat už dřív, zůstane bez stopy (dál hlásí stejnou chybu čáry).
 */
export function projectV74toV75(data: Obj): Obj {
  const model = data as unknown as Model;
  const have = Object.values((data['stairRules'] ?? {}) as Record<string, Obj>);
  const quiet = have.length && !have.some((r) => r['key'] === EXISTING_STAIR_RULES.key);
  return {
    ...data,
    stairs: mapRec(data['stairs'], (s) => {
      const zones = lineFootprint(model, s as unknown as StairLine);
      return {
        footprint: typeof zones === 'string' ? [] : zones,
        footprintFrom: 'line',
        division: DEFAULT_DIVISION,
        steps: {},
        ...s,
      };
    }),
    stairRules: {
      ...mapRec(data['stairRules'], (r) => ({ silent: false, ...r })),
      ...(quiet
        ? { [EXISTING_STAIR_RULES_ID]: { ...EXISTING_STAIR_RULES, id: EXISTING_STAIR_RULES_ID } }
        : {}),
    },
  };
}
