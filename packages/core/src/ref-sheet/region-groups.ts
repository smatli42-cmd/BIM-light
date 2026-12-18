// Skupiny položek listu před pojmenováním oblastí (navrh-pdf-podklad 4.4, PM2): shluky kresby, k nim popisky
// (odkazem nebo nejbližší kresbou) a samostatné bloky textů (specifikace, poznámky, titul listu).
import { BoxIndex, findLeaders } from './annotations.ts';
import { itemBox, overlaps, unionRect } from './bbox.ts';
import { UnionFind } from './grid.ts';
import type { RefItem, RefRect } from './types.ts';

/** Shluky obalů podle překryvu zvětšeného o mezeru; mřížka buněk šetří porovnání. */
export function cluster(boxes: readonly RefRect[], gap: number): number[][] {
  const uf = new UnionFind(boxes.length);
  const cells = new Map<string, number[]>();
  boxes.forEach((b, i) => {
    for (let x = Math.floor((b.x0 - gap) / gap); x <= Math.floor((b.x1 + gap) / gap); x++)
      for (let y = Math.floor((b.y0 - gap) / gap); y <= Math.floor((b.y1 + gap) / gap); y++) {
        const k = `${x},${y}`;
        const list = cells.get(k) ?? [];
        for (const j of list)
          if (uf.find(i) !== uf.find(j) && overlaps(b, boxes[j] as RefRect, gap)) uf.union(i, j);
        list.push(i);
        cells.set(k, list);
      }
  });
  const groups = new Map<number, number[]>();
  boxes.forEach((_, i) => groups.set(uf.find(i), [...(groups.get(uf.find(i)) ?? []), i]));
  return [...groups.values()];
}

export const groupRect = (g: readonly number[], boxes: readonly RefRect[]): RefRect =>
  g.map((i) => boxes[i] as RefRect).reduce(unionRect);

/** Skupina: indexy položek; text = skupina vznikla jen z textů (bez kresby). */
export interface Group {
  readonly members: number[];
  readonly textOnly: boolean;
}

/** Komu patří blok textů: přes odkaz, přes nejbližší kresbu, nebo většině bloku; −1 = nikomu. */
function blockOwners(
  block: readonly number[],
  ctx: { boxes: readonly RefRect[]; index: BoxIndex; bodyOf: readonly number[]; gap: number },
  leadTo: ReadonlyMap<number, number>,
): number[] {
  const viaLeader = block.map((t) => leadTo.get(t) ?? -1).find((g) => g >= 0);
  if (viaLeader !== undefined) return block.map(() => viaLeader);
  const own = block.map((t) => {
    const k = ctx.index.nearest(ctx.boxes[t] as RefRect, ctx.gap);
    return k < 0 ? -1 : (ctx.bodyOf[k] as number);
  });
  const counts = new Map<number, number>();
  for (const g of own) if (g >= 0) counts.set(g, (counts.get(g) ?? 0) + 1);
  const major = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
  return own.map((g) => (g >= 0 ? g : major));
}

/** Shluky kresby s popisky a samostatné bloky textů (indexy do items). */
export function groupItems(items: readonly RefItem[], gap: number): Group[] {
  const boxes = items.map(itemBox);
  const texts = items.flatMap((it, i) => (it.kind === 'text' ? [i] : []));
  const leaders = findLeaders(items, texts);
  const leaderItems = new Set(leaders.map((l) => l.item));
  const body = items.flatMap((it, i) => (it.kind !== 'text' && !leaderItems.has(i) ? [i] : []));
  const bodyBoxes = body.map((i) => boxes[i] as RefRect);
  const bodyOf: number[] = [];
  const out: Group[] = cluster(bodyBoxes, gap).map((g, gi) => {
    g.forEach((k) => (bodyOf[k] = gi));
    return { members: g.map((k) => body[k] as number), textOnly: false };
  });
  const index = new BoxIndex(bodyBoxes, gap);
  const leadTo = new Map<number, number>();
  for (const l of leaders) {
    const k = index.nearest({ x0: l.far.x, y0: l.far.y, x1: l.far.x, y1: l.far.y }, gap);
    if (k >= 0) leadTo.set(l.text, bodyOf[k] as number);
  }
  const ownerOf = new Map<number, number>();
  for (const block of cluster(
    texts.map((t) => boxes[t] as RefRect),
    gap,
  ).map((b) => b.map((k) => texts[k] as number))) {
    const owners = blockOwners(block, { boxes, index, bodyOf, gap }, leadTo);
    if (owners.includes(-1)) out.push({ members: [], textOnly: true });
    block.forEach((t, k) => {
      const g = owners[k] === -1 ? out.length - 1 : (owners[k] as number);
      ownerOf.set(t, g);
      out[g]?.members.push(t);
    });
  }
  const placed = new Set<number>();
  for (const l of leaders) {
    const g = leadTo.get(l.text) ?? ownerOf.get(l.text);
    if (g === undefined || placed.has(l.item)) continue;
    placed.add(l.item);
    out[g]?.members.push(l.item);
  }
  return out;
}
