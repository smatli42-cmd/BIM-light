// Další volná značka typu (docs/maketa-editor-typu.md pravidlo 6: kopie typu dostane další volnou značku).

/** První volná značka se stejným písmenem: base „P1“ → „P1“, je-li obsazená, první volné P2, P3… */
export function nextTypeMark(taken: Iterable<string>, base: string): string {
  const used = new Set(taken);
  if (base && !used.has(base)) return base;
  const prefix = /^\D*/.exec(base)?.[0] || 'T';
  let i = 1;
  while (used.has(`${prefix}${i}`)) i++;
  return `${prefix}${i}`;
}
