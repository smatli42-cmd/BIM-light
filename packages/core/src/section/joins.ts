// Spojování řezaných kusů v řezu (navrh-schodiste-materialy-rez 3.2, etapa MS1; Archicad priority stavebních
// materiálů, Revit Join Geometry): jedna funkce pro všechny prvky. Napřed trámy podle svých pravidel
// (beam-joins.ts, výsledek beze změny), pak překryvy kusů různých prvků podle priorit spojování materiálů:
// vyšší úroveň (`joinRank`) ořízne nižší, při stejné úrovni rozhodne pořadí druhu z tabulky druhů prvků
// (sloupec `sectionJoin`, základ 7), pak id. Řeší se páry, kde aspoň jeden druh má `resolve` (schodiště), dvě střechy
// (`roofsMeet`) a desky a střechy ze stejného materiálu (`mergesFlat`); stěny a desky mezi sebou spojuje už geometrie
// napojení. Stejný materiál po oříznutí na sebe jen doléhá a cut-lines ho nakreslí bez dělicí čáry.
import { polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model, Status } from '../model/types.ts';
import { rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import type { SectionJoin } from '../rules/kind-types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { joinBeamCuts, type JoinCutItem } from './beam-joins.ts';
import type { CutPiece } from './cut.ts';
import { minus } from './cut-minus.ts';

/** Druh prvku řezaného kusu (prvky v `elements` podle kategorie, schodiště a zábradlí podle své části). */
function kindOf(model: Model, id: Id): ElementKind | null {
  if (model.stairs?.[id]) return 'stair';
  if (model.railings?.[id]) return 'railing';
  if (model.footings[id]) return 'footing';
  if (model.ceilings[id]) return 'ceiling';
  if (model.beamBoxes[id]) return 'beamBox';
  const cat = model.elements[id]?.category;
  return cat === 'wall' || cat === 'slab' || cat === 'roof' || cat === 'beam' ? cat : null;
}

export const statusOf = (model: Model, id: Id): Status =>
  (model.footings[id] ?? model.ceilings[id] ?? model.beamBoxes[id] ?? model.elements[id])?.status ??
  'existing';

interface Ranked {
  readonly item: number;
  readonly id: Id;
  readonly kind: ElementKind | null;
  readonly join: SectionJoin;
  readonly rank: number;
  readonly material: Id;
  readonly status: Status;
  readonly rings: readonly (readonly Vec2[])[];
}

/** Má kus `a` přednost před kusem `b` (a ořízne b)? Průchozí druh (`through`), úroveň materiálu, pořadí druhu, id prvku. */
function wins(a: Ranked, b: Ranked): boolean {
  const [over, under] = [a.join.through?.includes(b.kind ?? ''), b.join.through?.includes(a.kind ?? '')];
  // Průchozí základ ořízne desku jen ve stejné fázi (stejně jako výkaz a 3D, footing/slab-cuts.ts).
  if (over || under) return !!over && canJoinStatus(a.status, b.status);
  if (a.rank !== b.rank) return a.rank > b.rank;
  if (a.join.order !== b.join.order) return a.join.order > b.join.order;
  return a.id < b.id;
}

const ranked = (model: Model, item: number, id: Id, join: SectionJoin, p: CutPiece): Ranked => ({
  item,
  id,
  kind: kindOf(model, id),
  join,
  rank: joinRank(model, p.materialId),
  material: p.materialId,
  status: statusOf(model, id),
  rings: p.shapes.map((s) => s.outer),
});

/** Sloupec `sectionJoin` tabulky druhů pro každou položku (null = neúčastní se). */
export const sectionJoinsOf = (model: Model, items: readonly JoinCutItem[]): (SectionJoin | null)[] =>
  items.map((it) => {
    const kind = kindOf(model, it.elementId);
    return kind ? rulesFor(kind).sectionJoin : null;
  });

/**
 * Desky a střechy: stejný materiál dvou prvků (vata stropu a vata střechy, dva stropy na sraz) je v řezu jedna
 * plocha i tam, kde se prvky překrývají (Archicad – stejný stavební materiál; nálezy z praxe 30. 12. 2026).
 */
export const mergesFlat = (
  a: { readonly kind: ElementKind | null; readonly material: Id },
  b: { readonly kind: ElementKind | null; readonly material: Id },
): boolean => a.material === b.material && isFlat(a.kind) && isFlat(b.kind);

/** Dvě střechy (vikýř a střecha pod ním) se řežou navzájem i z různých materiálů: šikmé konce skladeb se nepřekryjí. */
export const roofsMeet = (
  a: { readonly kind: ElementKind | null; readonly status: Status },
  b: { readonly kind: ElementKind | null; readonly status: Status },
): boolean => a.kind === 'roof' && b.kind === 'roof' && a.status === b.status;

const isFlat = (k: ElementKind | null) => k === 'slab' || k === 'roof' || k === 'beamBox';

/** Druh každé položky řezu. */
export const kindsOf = (model: Model, items: readonly JoinCutItem[]): (ElementKind | null)[] =>
  items.map((it) => kindOf(model, it.elementId));

/** Překryvy kusů různých prvků podle priorit spojování (páry s druhem `resolve`, stejný materiál desek a střech). */
export function joinPriorityCuts<T extends JoinCutItem>(model: Model, items: readonly T[]): T[] {
  const joins = sectionJoinsOf(model, items);
  if (!joins.some((j) => j?.resolve) && kindsOf(model, items).filter(isFlat).length < 2) return [...items];
  // Pořadí každého kusu se spočítá jednou (výkon: kusy × kusy jen při porovnání).
  const ranks = items.map((it, i) => {
    const join = joins[i];
    return join ? it.pieces.map((p) => ranked(model, i, it.elementId, join, p)) : [];
  });
  const all = ranks.flat();
  return items.map((it, i) => {
    const join = joins[i];
    if (!join) return it;
    const pieces = it.pieces.flatMap((p, k) => {
      const me = ranks[i]?.[k] as Ranked;
      const meets = (q: Ranked) =>
        q.join.resolve || join.resolve || roofsMeet(q, me) || (mergesFlat(q, me) && q.status === me.status);
      const cutters = all.filter((q) => q.item !== i && meets(q) && wins(q, me));
      if (!cutters.length) return [p];
      const cut = minus(
        [p],
        cutters.flatMap((q) => q.rings),
      );
      // Ořezávač jen sdílel obdélník a nic neubral: kus zůstane, jak byl (stejné pořadí vrcholů).
      const same =
        cut.length === 1 &&
        Math.abs(polygonsArea([...(cut[0] as CutPiece).shapes]) - polygonsArea([...p.shapes])) < 1e-6;
      return same ? [p] : cut;
    });
    return { ...it, pieces };
  });
}

/** Řezané kusy po spojení: trámy (beam-joins.ts), pak priority spojování materiálů. */
export function joinSectionCuts<T extends JoinCutItem>(model: Model, items: readonly T[]): T[] {
  return joinPriorityCuts(model, joinBeamCuts(model, items));
}
