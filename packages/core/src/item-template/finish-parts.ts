// Hotové díly předmětu (STAV-tvary-3d J, O, K, L): sloučení se zaobleným spojem, odečtení dílů a dutin, nakonec lem
// a švy na výsledném povrchu. Každý krok hlídá počet trojúhelníků kusu.
import { MAX_TRIANGLES, triangleCount } from '../mesh/index.ts';
import type { PartDef } from './custom-types.ts';
import type { FormulaIssue } from './formula/ast.ts';
import { joinParts, NO_JOIN, shownRoot } from './join-parts.ts';
import type { PartSolid, PartsResult } from './parts.ts';
import { NO_KERNEL, subtractParts, withoutCavity } from './subtract-parts.ts';
import type { TrimJob } from './trim-job.ts';
import { applyTrims, NO_TRIM } from './trim-parts.ts';

/** Součet trojúhelníků sítí kusu nad limit (navrh-3d-tvary 5.3): chyba u dílu, který ho překročí. */
export function meshLimitIssue(parts: readonly PartDef[], solids: readonly PartSolid[]): FormulaIssue | null {
  let sum = 0;
  for (const s of solids) {
    if (!s.mesh) continue;
    sum += triangleCount(s.mesh);
    if (sum <= MAX_TRIANGLES) continue;
    const k = parts.findIndex((p) => p.id === s.part);
    return {
      path: `parts[${k}].shape`,
      message: `sítě kusu mají přes ${MAX_TRIANGLES} trojúhelníků – zmenši počet dílků (segments) nebo kopií`,
    };
  }
  return null;
}

/** Sloučení, odečtení, lem a švy na dílech s hotovými čísly. */
export function finishParts(
  parts: readonly PartDef[],
  solids: readonly PartSolid[],
  trims: readonly TrimJob[],
  issues: readonly FormulaIssue[],
): PartsResult {
  const early = meshLimitIssue(parts, solids);
  if (early || issues.length)
    return { solids: early ? [] : solids.map(withoutCavity), issues: early ? [...issues, early] : issues };
  const whole = joinParts(parts, solids);
  if (whole.issues.length) return { ...whole, solids: whole.solids.map(withoutCavity) };
  const shown = new Set(solids.map((s) => s.part));
  // Odečítat ze sloučeného dílu jde i pod jménem dílu, který v něm splynul.
  const cuts = parts.map((p) =>
    p.from ? { ...p, from: p.from.map((id) => shownRoot(parts, id, shown)) } : p,
  );
  const cut = subtractParts(cuts, whole.solids);
  const notes = [...whole.notes, ...cut.notes];
  // Bez knihovny povrch ještě není hotový a čára by na něm neležela.
  const waits = trims.length > 0 && notes.some((n) => n === NO_JOIN || n === NO_KERNEL);
  const done =
    waits || cut.issues.length || !trims.length ? cut : applyTrims(parts, trims, cut.solids, shown);
  const heavy = meshLimitIssue(parts, done.solids);
  if (heavy) return { solids: [], issues: [heavy] };
  return { ...done, notes: [...notes, ...(waits ? [NO_TRIM] : done === cut ? [] : done.notes)] };
}
