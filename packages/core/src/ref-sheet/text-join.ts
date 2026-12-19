// Slepení textů rozložených na znaky (fronta-nalezu-2 PK-3): CAD bez spojeného řetězce vyvede každý znak
// otočeného textu s vlastní maticí; čtení z nich dělalo kóty „6“, „0“, „0“. Znaky stejné hladiny, barvy, výšky
// a směru, které na sebe navazují po směru textu (mezera do 0,6 výšky, odsazení napříč do 0,2 výšky), se slepí;
// větší mezera do 1 výšky dá mezeru v řetězci.
import type { RawText } from './types.ts';

const GAP_JOIN = 0.6;
const GAP_SPACE = 1;
const ACROSS = 0.2;

const dirOf = (t: RawText) => {
  const a = (t.angle * Math.PI) / 180;
  return { x: Math.cos(a), y: Math.sin(a) };
};

const sameKind = (a: RawText, b: RawText) =>
  a.layer === b.layer &&
  a.color === b.color &&
  Math.abs(a.height - b.height) <= 0.1 * a.height &&
  Math.abs(((a.angle - b.angle + 540) % 360) - 180) < 1;

/** Mezera od konce a k začátku b po směru a; null = b nenavazuje. */
function gapTo(a: RawText, b: RawText): number | null {
  if (!sameKind(a, b)) return null;
  const u = dirOf(a);
  const dx = b.at.x - a.at.x;
  const dy = b.at.y - a.at.y;
  const across = Math.abs(dx * -u.y + dy * u.x);
  const gap = dx * u.x + dy * u.y - a.width;
  return across <= ACROSS * a.height && gap >= -0.3 * a.height && gap <= GAP_SPACE * a.height ? gap : null;
}

/** Mřížka začátků textů po 5 mm – hledá se jen kolem konce textu. */
const CELL = 5;
type Grid = Map<string, number[]>;
const key = (x: number, y: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;

function gridOf(texts: readonly RawText[]): Grid {
  const g: Grid = new Map();
  texts.forEach((t, i) => {
    const k = key(t.at.x, t.at.y);
    g.set(k, [...(g.get(k) ?? []), i]);
  });
  return g;
}

/** Texty, jejichž začátek leží do 1,2 výšky od konce a. */
function near(a: RawText, grid: Grid): number[] {
  const u = dirOf(a);
  const [ex, ey] = [a.at.x + u.x * a.width, a.at.y + u.y * a.width];
  const r = Math.ceil((1.2 * a.height) / CELL);
  const out: number[] = [];
  const [cx, cy] = [Math.floor(ex / CELL), Math.floor(ey / CELL)];
  for (let i = cx - r; i <= cx + r; i++)
    for (let j = cy - r; j <= cy + r; j++) out.push(...(grid.get(`${i},${j}`) ?? []));
  return out;
}

/** Nejbližší navazující text k a (index), nebo -1. */
function nextOf(a: RawText, texts: readonly RawText[], grid: Grid, used: readonly boolean[]): number {
  let best = -1;
  let bestGap = Infinity;
  for (const j of near(a, grid)) {
    const b = texts[j] as RawText;
    if (used[j] || b === a) continue;
    const g = gapTo(a, b);
    if (g !== null && g < bestGap) [best, bestGap] = [j, g];
  }
  return best;
}

/** Slepí navazující texty do řetězců (od textu bez předchůdce); ostatní nechá, jak jsou. */
export function joinTexts(texts: readonly RawText[]): { texts: RawText[]; joined: number } {
  const grid = gridOf(texts);
  const hasPrev = texts.map(() => false);
  texts.forEach((a, i) =>
    near(a, grid).forEach((j) => (hasPrev[j] ||= j !== i && gapTo(a, texts[j] as RawText) !== null)),
  );
  const used = texts.map(() => false);
  const out: RawText[] = [];
  let joined = 0;
  const order = texts.map((_, i) => i).sort((i, j) => Number(hasPrev[i]) - Number(hasPrev[j]));
  for (const i of order) {
    if (used[i]) continue;
    used[i] = true;
    let cur = texts[i] as RawText;
    for (let j = nextOf(cur, texts, grid, used); j >= 0; j = nextOf(cur, texts, grid, used)) {
      const b = texts[j] as RawText;
      const gap = gapTo(cur, b) as number;
      used[j] = true;
      joined++;
      const str = cur.str + (gap > GAP_JOIN * cur.height ? ' ' : '') + b.str;
      cur = { ...cur, str, width: cur.width + gap + b.width };
    }
    out.push(cur);
  }
  return { texts: out, joined };
}
