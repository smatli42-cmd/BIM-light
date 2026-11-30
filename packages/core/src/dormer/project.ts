// Vikýře v projektu: prázdný seznam v novém projektu i migrace 58 → 59 (a výměny v krovu zapnuté).
type Obj = Record<string, unknown>;

/** Doplní prázdný seznam vikýřů (co projekt má, zůstane). */
export const withDormers = <T extends Obj>(data: T): T => (data['dormers'] ? data : { ...data, dormers: {} });

/**
 * Migrace 58 → 59: seznam vikýřů; generátory krovu dostanou výměny zapnuté (pole „Vytvořit výměny“ bylo
 * dosud bez účinku – otvory ve střeše nebyly, takže se tvar krovu nezmění).
 */
export function projectV58toV59(data: Obj): Obj {
  const frames = (data['roofFrames'] ?? {}) as Record<string, Obj>;
  const roofFrames = Object.fromEntries(
    Object.entries(frames).map(([k, f]) => [
      k,
      { ...f, settings: { ...(f['settings'] as Obj), trimmers: true } },
    ]),
  );
  return withDormers({ ...data, roofFrames });
}
