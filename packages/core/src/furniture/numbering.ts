// Čísla nábytku za sebou (zadání uživatele 2026-12-22 „skrine popisou za sebou to znamena A01, A02“): skupiny se
// stejným označením (stejné skříně, sestava, předmět) dostanou v daném pořadí nejmenší volná čísla své řady.
// Ručně zapsané označení se nemění. Podřízená označení kusů sestav dopočítá krok po příkazu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { formatMark, furnitureMarks, furniturePieces, withMarks, type PieceKind } from './marks.ts';
import { cabinetMarkGroups } from './type-marks.ts';

/** Kusy se společným označením. `carriers` = kdo číslo nese (skříně, sestavy, předmět), `pieces` = všechny kusy. */
export interface MarkGroup {
  readonly kind: PieceKind;
  readonly mark: string;
  readonly manual: boolean;
  readonly carriers: readonly Id[];
  readonly pieces: readonly Id[];
}

function markGroups(m: Model): MarkGroup[] {
  const marks = furnitureMarks(m);
  const items = furniturePieces(m)
    .filter((p) => p.kind === 'item')
    .map((p): MarkGroup => ({
      kind: 'item',
      mark: marks.get(p.id) ?? '',
      manual: !!m.items[p.id]?.manualMark,
      carriers: [p.id],
      pieces: [p.id],
    }));
  return [...cabinetMarkGroups(m).map((g): MarkGroup => ({ kind: 'cabinet', ...g })), ...items];
}

export interface Numbering {
  /** Kusy, které se číslují, v pořadí čísel (jiné kusy číslo nechají, jen ustoupí). */
  readonly order: readonly Id[];
  /** Kusy, které si číslo nechají (mají popisku na výkrese). */
  readonly keep?: ReadonlySet<Id>;
  /** První číslo řady (výchozí 1). */
  readonly start?: number;
}

const low = (s: string) => s.trim().toLowerCase();

/** Model s novými čísly; stejný objekt, když se nic nezměnilo. */
export function numberFurniture(m: Model, o: Numbering): Model {
  const at = new Map(o.order.map((id, i) => [id, i]));
  const rank = (g: MarkGroup) => Math.min(...g.pieces.map((id) => at.get(id) ?? Infinity));
  const groups = markGroups(m);
  const fixed = groups.filter((g) => g.manual || g.pieces.some((id) => o.keep?.has(id)));
  const open = groups.filter((g) => !fixed.includes(g)).map((g) => ({ g, rank: rank(g) }));
  const targets = open.filter((x) => x.rank < Infinity).sort((a, b) => a.rank - b.rank);
  const used = new Set(fixed.map((g) => low(g.mark)));
  const out = new Map<Id, string>();
  const give = (g: MarkGroup, start: number) => {
    let n = start;
    while (used.has(low(formatMark(g.kind, n)))) n++;
    const mark = formatMark(g.kind, n);
    used.add(low(mark));
    if (mark !== g.mark) for (const id of g.carriers) out.set(id, mark);
  };
  for (const { g } of targets) give(g, o.start ?? 1);
  // Ostatní kusy číslo nechají; kdo ho právě ztratil, dostane další volné až po všech, kdo si své nechali.
  const rest = open.filter((x) => x.rank === Infinity).map((x) => x.g);
  const lost = rest.filter((g) => !g.mark || used.has(low(g.mark)));
  for (const g of rest) if (!lost.includes(g)) used.add(low(g.mark));
  for (const g of lost) give(g, 1);
  return out.size ? withCarriers(m, out) : m;
}

function withCarriers(m: Model, marks: ReadonlyMap<Id, string>): Model {
  const furnitureAssemblies = { ...m.furnitureAssemblies };
  for (const [id, mark] of marks) {
    const a = furnitureAssemblies[id];
    if (a) furnitureAssemblies[id] = { ...a, mark };
  }
  return withMarks({ ...m, furnitureAssemblies }, marks);
}

/** Kusy s navázanou popiskou na kterémkoli výkrese (půdorys, řez, pohled). */
export function piecesWithTag(m: Model): ReadonlySet<Id> {
  const out = new Set<Id>();
  for (const d of Object.values(m.drafts))
    if (d.shape.kind === 'label' && d.shape.link) out.add(d.shape.link.elementId);
  return out;
}
