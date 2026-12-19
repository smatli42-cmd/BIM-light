// Výrok porovnání model × výkres (pdf_compare, fronta-nalezu-2 PK2-1).

/**
 * Výrok porovnání (fronta-nalezu-2 PK2-1): bez dílů, bez obrysů nebo bez jediného páru je „unverified“
 * s důvodem – nic se neporovnalo, takže to není shoda; jinak ok / differs.
 */
export function verdictOf(
  parts: number,
  outlines: number,
  pairs: readonly { ok: boolean }[],
  unpaired: number,
) {
  const reason = !parts
    ? 'model nemá v pohledu žádný viditelný díl'
    : !outlines
      ? 'výkres nemá ve výběru žádný obrys'
      : !pairs.length
        ? 'žádný díl se nespároval s obrysem výkresu (jiný pohled, měřítko nebo oblast?)'
        : null;
  if (reason) return { match: false, verdict: 'unverified' as const, reason };
  const match = pairs.every((p) => p.ok) && !unpaired;
  return { match, verdict: match ? ('ok' as const) : ('differs' as const) };
}
