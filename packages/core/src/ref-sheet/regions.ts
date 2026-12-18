// Oblasti pohledů (navrh-pdf-podklad 4.4): shluky kresby oddělené mezerou. Rámeček listu se vynechá, titulek
// je nejvýraznější text s klíčovým slovem, druh se odhadne z titulku, razítko z hladiny nebo z polohy a textů.
// Rozbor jen navrhuje – oblast, druh i měřítko volí AI.
import { inRect, itemBox, overlaps, rectCenter, rectGap, unionRect } from './bbox.ts';
import { UnionFind } from './grid.ts';
import { layerRole } from './layers.ts';
import type { RefItem, RefSheet, RefRect } from './types.ts';

export type RefRegionKind = 'plan' | 'elevation' | 'section' | 'detail' | 'legend' | 'title' | 'unknown';

export interface RefRegion {
  readonly id: string;
  readonly rect: RefRect;
  readonly kind: RefRegionKind;
  readonly title: string | null;
  readonly items: number;
  readonly texts: number;
}

/** Mezera mezi pohledy (mm papíru) a podíl stránky, nad který je položka rámeček. */
export const REGION_GAP = 6;
const FRAME_SHARE = 0.6;
const MIN_ITEMS = 3;

const KIND_WORDS: readonly { kind: RefRegionKind; roots: readonly string[] }[] = [
  { kind: 'plan', roots: ['pudorys', 'plan'] },
  { kind: 'elevation', roots: ['pohled', 'elevation', 'view'] },
  { kind: 'section', roots: ['rez', 'section'] },
  { kind: 'detail', roots: ['detail'] },
  { kind: 'legend', roots: ['legend', 'vysvetliv'] },
  { kind: 'title', roots: ['razitk', 'investor', 'zakazk', 'vypracoval'] },
];

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const kindOfText = (s: string): RefRegionKind | null =>
  KIND_WORDS.find((k) => k.roots.some((r) => plain(s).includes(r)))?.kind ?? null;

/** Shluky položek (index do pole) podle překryvu obalů zvětšených o mezeru; mřížka buněk šetří porovnání. */
function cluster(boxes: readonly RefRect[], gap: number): number[][] {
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

/** Malé shluky (pár položek) přidá k nejbližšímu velkému do 3 mezer, jinak je zahodí. */
function absorbSmall(groups: number[][], boxes: readonly RefRect[], gap: number): number[][] {
  const big = groups.filter((g) => g.length >= MIN_ITEMS);
  const rects = big.map((g) => g.map((i) => boxes[i] as RefRect).reduce(unionRect));
  for (const g of groups) {
    if (g.length >= MIN_ITEMS) continue;
    const r = g.map((i) => boxes[i] as RefRect).reduce(unionRect);
    let best = -1;
    rects.forEach((q, k) => {
      if (rectGap(r, q) <= gap * 3 && (best < 0 || rectGap(r, q) < rectGap(r, rects[best] as RefRect)))
        best = k;
    });
    if (best >= 0) big[best]?.push(...g);
  }
  return big;
}

/** Titulek a druh oblasti z textů. */
function titleOf(texts: readonly Extract<RefItem, { kind: 'text' }>[]) {
  const keyed = texts.filter((t) => kindOfText(t.str) !== null);
  const pool = keyed.length ? keyed : texts;
  const best = [...pool].sort((a, b) => b.height - a.height)[0];
  return { title: best?.str ?? null, kind: best ? kindOfText(best.str) : null };
}

/** Razítko: většina položek na hladině s rolí „title“, nebo hodně textů v pravém dolním rohu. */
function looksLikeTitle(items: readonly RefItem[], rect: RefRect, sheet: RefSheet): boolean {
  const titled = items.filter((i) => layerRole(i.layer) === 'title').length;
  if (sheet.sourceLayers && titled > items.length / 2) return true;
  const texts = items.filter((i) => i.kind === 'text').length;
  const c = rectCenter(rect);
  return texts >= 5 && texts > items.length * 0.3 && c.x > sheet.size.w * 0.6 && c.y < sheet.size.h * 0.35;
}

/** Navrhne oblasti listu (R1, R2 … po řádcích shora zleva). */
export function findRegions(sheet: RefSheet, gap = REGION_GAP): RefRegion[] {
  const frameW = sheet.size.w * FRAME_SHARE;
  const frameH = sheet.size.h * FRAME_SHARE;
  const items = sheet.items.filter((it) => {
    const b = itemBox(it);
    return b.x1 - b.x0 < frameW && b.y1 - b.y0 < frameH;
  });
  const boxes = items.map(itemBox);
  const groups = absorbSmall(cluster(boxes, gap), boxes, gap);
  const raw = groups.map((g) => {
    const its = g.map((i) => items[i] as RefItem);
    const rect = g.map((i) => boxes[i] as RefRect).reduce(unionRect);
    const texts = its.filter((i): i is Extract<RefItem, { kind: 'text' }> => i.kind === 'text');
    const t = titleOf(texts);
    const kind: RefRegionKind = looksLikeTitle(its, rect, sheet) ? 'title' : (t.kind ?? 'unknown');
    return { rect, kind, title: t.title, items: its.length, texts: texts.length };
  });
  raw.sort((a, b) => b.rect.y1 - a.rect.y1 || a.rect.x0 - b.rect.x0);
  return raw.map((r, i) => ({ id: `R${i + 1}`, ...r }));
}

/** Leží položka v oblasti (střed obalu uvnitř)? */
export const inRegion = (it: RefItem, r: RefRect): boolean => inRect(rectCenter(itemBox(it)), r);
