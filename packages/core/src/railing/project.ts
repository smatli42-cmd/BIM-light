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

/** Migrace 70 → 71: sloupky typů zábradlí dostanou kotvení shora a místo uprostřed stupně (oprava S3). */
export const projectV70toV71 = (data: Obj): Obj => ({
  ...data,
  railingTypes: Object.fromEntries(
    Object.entries((data['railingTypes'] ?? {}) as Record<string, Obj>).map(([k, t]) => [
      k,
      { ...t, posts: { mount: 'top', onTread: 'middle', anchor: 150, ...(t['posts'] as Obj) } },
    ]),
  ),
});

/**
 * Migrace 71 → 72 (připomínky uživatele 2026-12-02): sloupek dostane profil (jekl, trubka podle tvaru nebyl –
 * jekl), přesah madla zvlášť na začátku a konci (z dosavadního `extension`); zábradlí přesah z typu a nulové
 * prodloužení konců.
 */
export const projectV71toV72 = (data: Obj): Obj => ({
  ...data,
  railingTypes: Object.fromEntries(
    Object.entries((data['railingTypes'] ?? {}) as Record<string, Obj>).map(([k, t]) => {
      const { extension, ...rest } = t;
      const ext = typeof extension === 'number' ? extension : 300;
      const posts = { profile: 'rect-tube', ...(t['posts'] as Obj) };
      return [k, { extensionStart: ext, extensionEnd: ext, ...rest, posts }];
    }),
  ),
  railings: Object.fromEntries(
    Object.entries((data['railings'] ?? {}) as Record<string, Obj>).map(([k, r]) => [
      k,
      { extensionStart: null, extensionEnd: null, extendStart: 0, extendEnd: 0, ...r },
    ]),
  ),
});
