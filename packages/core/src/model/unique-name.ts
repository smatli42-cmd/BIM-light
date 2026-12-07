// Volné jméno nového nebo zkopírovaného prvku, typu, materiálu či pohledu (fronta-nalezu R1207-6): jedna
// funkce pro jádro i aplikaci. Jako Revit / Archicad: „X“, je-li obsazené, „X (2)“, „X (3)“…

/** První volné jméno: `base`, jinak `numbered(2)`, `numbered(3)`… (výchozí „base (n)“). */
export function uniqueName(
  taken: Iterable<string>,
  base: string,
  numbered: (i: number) => string = (i) => `${base} (${i})`,
): string {
  const names = taken instanceof Set ? (taken as Set<string>) : new Set(taken);
  let name = base;
  for (let i = 2; names.has(name); i++) name = numbered(i);
  return name;
}
