// Schodiště v projektu (S1): prázdné seznamy v novém projektu a migrace 67 → 68. Typ a sady pravidel se
// z knihovny zkopírují až s prvním schodištěm (library.ts), starší projekty se jinak nemění.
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
