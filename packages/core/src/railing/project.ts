// Zábradlí v projektu (S3): prázdné seznamy v novém projektu a migrace 69 → 70. Typy a pravidla se
// z knihovny zkopírují až s prvním zábradlím (library.ts).
type Obj = Record<string, unknown>;

export const withRailings = <T extends Obj>(data: T): T => ({
  ...data,
  railings: data['railings'] ?? {},
  railingTypes: data['railingTypes'] ?? {},
  railingRules: data['railingRules'] ?? {},
});

/** Migrace 69 → 70: zábradlí (prázdné seznamy); schodiště se nemění. */
export const projectV69toV70 = (data: Obj): Obj => withRailings(data);
