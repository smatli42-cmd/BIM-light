// Upozornění přenosu změny do propojených instancí (revize 08-2): přenos nahrazuje prvky ostatních instancí
// kopiemi, a tím v nich zaniknou kóty a značky, které na prvcích visely a nebyly součástí skupiny (kóta ven
// ze skupiny, značka typu, výšková kóta, popis skladby). Dřív potichu; teď to příkaz ohlásí (Revit varuje).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

const ANNOTATIONS = [
  'dimensions',
  'wallTags',
  'levelDims',
  'planLevelDims',
  'sectionDims',
  'compositionTags',
] as const;

/** Počet kót a značek, které přenos smazal a které nebyly členy přepsaných instancí. */
export function lostAnnotations(before: Model, after: Model, members: ReadonlySet<Id>): number {
  let n = 0;
  for (const key of ANNOTATIONS)
    for (const id of Object.keys(before[key])) if (!after[key][id] && !members.has(id)) n++;
  return n;
}

/** Hláška o smazaných kótách a značkách (česká čísla: 1 kóta, 2–4 kóty, 5 kót). */
export function lostAnnotationsNote(n: number): string {
  const what =
    n === 1
      ? '1 kótu nebo značku, která nebyla'
      : n <= 4
        ? `${n} kóty nebo značky, které nebyly`
        : `${n} kót nebo značek, které nebyly`;
  return `Přenos změny do propojených skupin smazal ${what} součástí skupiny (Zpět je vrátí).`;
}

export const LOST_RAILINGS_NOTE = 'Zábradlí v přepsané instanci skupiny zaniklo (Zpět ho vrátí).';

const memberIds = (m: Model) => new Set(Object.values(m.groups).flatMap((g) => g.memberIds));

/**
 * Zaniklo přenosem některé zábradlí (hostované na prvku, který přenos nahradil)? Zábradlí, které je samo členem
 * skupiny, a zábradlí nahrazeného schodiště dostaly nástupce s novým id – ta nezanikla (A20).
 */
export function lostRailings(before: Model, after: Model): boolean {
  const [was, now] = [memberIds(before), memberIds(after)];
  const gone = Object.keys(before.railings).filter((id) => !after.railings[id] && !was.has(id));
  const heirs = Object.keys(after.railings).filter((id) => !before.railings[id] && !now.has(id));
  return gone.length > heirs.length;
}
