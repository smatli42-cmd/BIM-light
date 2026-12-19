// Rozdělení skupiny s víc nadpisy pohledů (fronta-nalezu-2 PK-4): na listu bez hladin leží pohledy blíž než
// mezera oblastí nebo je spojí společná čára (podlaha, osa). Skupina se rozdělí na tolik dílů, kolik má nadpisů:
// kresba bez dlouhých spojovacích čar se shlukne s malou mezerou a shluky připadnou nejbližšímu nadpisu.
// Spojovací čára nepatří žádnému dílu (roztáhla by jeho obdélník přes sousední pohled).
import { itemBox, rectGap, unionRect } from './bbox.ts';
import { cluster, type Group } from './region-groups.ts';
import { kindOfText } from './region-words.ts';
import type { RefItem, RefRect } from './types.ts';

/** Druhy textu, které jsou nadpisem pohledu (ne legenda ani razítko). */
const VIEW_KINDS = new Set(['plan', 'elevation', 'section', 'detail']);
/** Nadpis pohledu je aspoň tak vysoký vůči největšímu nadpisu skupiny (menší „viz detail“ je popisek). */
const TITLE_HEIGHT_SHARE = 0.8;
/** Čára delší než tento podíl rozměru skupiny spojuje pohledy – do shlukování nevstupuje. */
const BRIDGE_SHARE = 0.6;
/** Mezera shlukování uvnitř skupiny jako podíl mezery oblastí. */
const INNER_GAP_SHARE = 0.25;

/** Nadpisy pohledů ve skupině (indexy do items). */
function viewTitles(members: readonly number[], items: readonly RefItem[]): number[] {
  const cand = members.filter((i) => {
    const it = items[i] as RefItem;
    return it.kind === 'text' && VIEW_KINDS.has(kindOfText(it.str) ?? '');
  });
  const h = (i: number) => ((items[i] as RefItem & { height?: number }).height ?? 0) as number;
  const max = Math.max(0, ...cand.map(h));
  return cand.filter((i) => h(i) >= max * TITLE_HEIGHT_SHARE);
}

/** Dlouhá čára přes skupinu (podlaha pod dvěma pohledy). */
function isBridge(it: RefItem, all: RefRect): boolean {
  if (it.kind !== 'line') return false;
  const b = itemBox(it);
  return b.x1 - b.x0 > (all.x1 - all.x0) * BRIDGE_SHARE || b.y1 - b.y0 > (all.y1 - all.y0) * BRIDGE_SHARE;
}

/** Index nejbližšího obdélníku. */
const nearest = (r: RefRect, rects: readonly RefRect[]): number =>
  rects.reduce((best, q, k) => (rectGap(r, q) < rectGap(r, rects[best] as RefRect) ? k : best), 0);

/** Rozdělí skupinu podle nadpisů pohledů; null = nejde (méně než dva nadpisy nebo nadpis bez kresby). */
function splitGroup(g: Group, items: readonly RefItem[], gap: number): Group[] | null {
  const titles = viewTitles(g.members, items);
  if (g.textOnly || titles.length < 2) return null;
  const all = g.members.map((i) => itemBox(items[i] as RefItem)).reduce(unionRect);
  const bridges = new Set(g.members.filter((i) => isBridge(items[i] as RefItem, all)));
  const body = g.members.filter((i) => (items[i] as RefItem).kind !== 'text' && !bridges.has(i));
  const boxes = body.map((i) => itemBox(items[i] as RefItem));
  const titleBoxes = titles.map((i) => itemBox(items[i] as RefItem));
  const parts = titles.map(() => [] as number[]);
  const rects: (RefRect | null)[] = titles.map(() => null);
  for (const c of cluster(boxes, gap * INNER_GAP_SHARE)) {
    const r = c.map((k) => boxes[k] as RefRect).reduce(unionRect);
    const t = nearest(r, titleBoxes);
    parts[t]?.push(...c.map((k) => body[k] as number));
    rects[t] = rects[t] ? unionRect(rects[t] as RefRect, r) : r;
  }
  if (rects.some((r) => r === null)) return null;
  const done = new Set([...titles, ...parts.flat(), ...bridges]);
  titles.forEach((t, k) => parts[k]?.push(t));
  for (const i of g.members.filter((m) => !done.has(m)))
    parts[nearest(itemBox(items[i] as RefItem), rects as RefRect[])]?.push(i);
  return parts.map((members) => ({ members, textOnly: false }));
}

/** Skupiny s víc nadpisy pohledů rozdělí; ostatní nechá. */
export function splitByTitles(groups: readonly Group[], items: readonly RefItem[], gap: number): Group[] {
  return groups.flatMap((g) => splitGroup(g, items, gap) ?? [g]);
}
