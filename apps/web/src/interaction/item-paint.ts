// Kresba panelu nebo dílu v pohledu, na rozvinuté desce i nad 3D (docs/maketa-menu-nabytku.md 5 a 6): plocha hostitele
// dodá jen průmět bodu projektu na obrazovku. Tvar je skutečný čtyřúhelník kusu se vzorem prošití, u vlastního dílu
// obrys jeho šablony, takže náhled leží přesně na hotovém kusu.
import {
  fullParams,
  ghostBox,
  sourceKey,
  typeTemplate,
  type Item,
  type ItemParams,
  type Model,
  type Vec2,
  type Vec3,
} from '@bim-light/core';
import { FLASH, seg, SELECT, type Ctx } from '../render/overlay.ts';
import { partPaths, partTemplate } from '../ui/item-place/part-paths.ts';

/** Průmět bodu projektu (mm) na plátno (px). */
export type Project = (p: Vec3) => Vec2;
/** duch = pod kurzorem, vybrany = modře, klid = ostatní kusy na ploše. */
export type ItemLook = 'duch' | 'vybrany' | 'klid' | 'nejde';

const STILL = '#6b7480';
const COLOR: Readonly<Record<ItemLook, string>> = {
  duch: SELECT,
  vybrany: SELECT,
  klid: STILL,
  nejde: FLASH,
};
const FILL: Readonly<Record<ItemLook, number>> = { duch: 0.3, vybrany: 0.32, klid: 0.16, nejde: 0.2 };

type Seg = readonly [number, number, number, number];
type At = (x: number, y: number) => Vec2;

export function ringPath(ctx: Ctx, pts: readonly Vec2[]) {
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

const steps = (n: number) => Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i + 1) / n);
const cells = (size: number, pitch: number) => Math.max(1, Math.round(size / pitch));

/** Prošití jednoho pole v jeho poměrných souřadnicích. */
export function seams(p: ItemParams): readonly Seg[] {
  const [nx, ny] = [
    cells(Number(p['width']), Number(p['pitch'])),
    cells(Number(p['height']), Number(p['pitch'])),
  ];
  const cols = steps(nx).map((x): Seg => [x, 0, x, 1]);
  const rows = steps(ny).map((y): Seg => [0, y, 1, y]);
  switch (p['pattern']) {
    case 'channelsV':
      return cols;
    case 'channelsH':
      return rows;
    case 'squares':
      return [...cols, ...rows];
    case 'piped':
      return [
        [0.05, 0.05, 0.95, 0.05],
        [0.95, 0.05, 0.95, 0.95],
        [0.95, 0.95, 0.05, 0.95],
        [0.05, 0.95, 0.05, 0.05],
      ];
    case 'diamonds':
      return Array.from({ length: nx * ny }, (_, n): Seg[] => {
        const [i, j] = [n % nx, Math.floor(n / nx)];
        return [
          [i / nx, j / ny, (i + 1) / nx, (j + 1) / ny],
          [(i + 1) / nx, j / ny, i / nx, (j + 1) / ny],
        ];
      }).flat();
    default:
      return [];
  }
}

/** Obrys pole se zaoblenými rohy v poměrných souřadnicích. */
function rounded(corner: number, w: number, h: number): readonly (readonly [number, number])[] {
  const r = Math.min(corner, w / 2, h / 2);
  if (!(r > 0))
    return [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
  const [rx, ry] = [r / w, r / h];
  const arc = (cx: number, cy: number, from: number) =>
    [0, 1, 2, 3, 4].map((i) => {
      const a = ((from + i * 22.5) * Math.PI) / 180;
      return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;
    });
  return [...arc(rx, ry, 180), ...arc(1 - rx, ry, 270), ...arc(1 - rx, 1 - ry, 0), ...arc(rx, 1 - ry, 90)];
}

/** Pole panelu: řada a mřížka s mezerou, každé se svým prošitím. */
function paintCushion(ctx: Ctx, at: At, p: ItemParams) {
  const [w, h, gap] = [Number(p['width']), Number(p['height']), Number(p['gap'] ?? 0)];
  const [cols, rows] = [Number(p['cols'] ?? 1), Number(p['rows'] ?? 1)];
  const [W, H] = [cols * w + (cols - 1) * gap, rows * h + (rows - 1) * gap];
  const lines = seams(p);
  const fields: At[] = [];
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++)
      fields.push((x, y) => at((i * (w + gap) + x * w) / W, (j * (h + gap) + y * h) / H));
  ctx.beginPath();
  const round = rounded(Number(p['corner'] ?? 0), w, h);
  for (const f of fields)
    ringPath(
      ctx,
      round.map(([x, y]) => f(x, y)),
    );
  fillStroke(ctx);
  for (const f of fields) for (const [a, b, c, d] of lines) seg(ctx, f(a, b), f(c, d));
}

/** Výplň lehce průhledná, obrys plný. */
function fillStroke(ctx: Ctx, rule: CanvasFillRule = 'nonzero') {
  ctx.fill(rule);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.restore();
}

function paintPart(ctx: Ctx, at: At, m: Model, key: string, p: ItemParams, size: Vec2): boolean {
  const t = partTemplate(m, key);
  if (!t) return false;
  const { fills, lines } = partPaths(m, t, p);
  const to = (q: Vec2) => at(q.x / size.x, q.y / size.y);
  for (const rings of fills) {
    ctx.beginPath();
    for (const r of rings) ringPath(ctx, r.map(to));
    fillStroke(ctx, 'evenodd');
  }
  for (const l of lines) for (let i = 1; i < l.length; i++) seg(ctx, to(l[i - 1] as Vec2), to(l[i] as Vec2));
  return fills.length > 0;
}

const mid = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
const far = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const spread = (pts: readonly Vec2[]) => {
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};

/** Obrys kusu na obrazovce: přední a zadní čtyřúhelník; null = kus nemá tvar. */
export function itemOnScreen(m: Model, it: Item, to: Project) {
  const g = ghostBox(m, it);
  return g && { back: g.back.map(to), front: g.front.map(to), box: g };
}

/** Kus v pohledu; kreslí se zepředu, z hrany jen jako kvádr. `mirrored` = pohled zrcadlí vodorovnou osu kusu. */
export function paintItem(ctx: Ctx, to: Project, m: Model, it: Item, look: ItemLook) {
  const g = itemOnScreen(m, it, to);
  const type = m.itemTypes[it.typeId];
  if (!g || !type) return;
  ctx.save();
  ctx.strokeStyle = COLOR[look];
  ctx.fillStyle = COLOR[look];
  ctx.lineWidth = look === 'klid' ? 1 : 1.5;
  ctx.globalAlpha = FILL[look];
  // Boky kvádru: zadní obrys spojený s předním.
  const sides = g.front.map((p, i) => {
    const j = (i + 1) % g.front.length;
    return [p, g.front[j], g.back[j], g.back[i]] as Vec2[];
  });
  for (const q of sides) {
    ctx.beginPath();
    ringPath(ctx, q);
    fillStroke(ctx);
  }
  if (spread(g.front) > 4) paintFront(ctx, to, m, it, g.box.front);
  ctx.restore();
}

function paintFront(ctx: Ctx, to: Project, m: Model, it: Item, front: readonly Vec3[]) {
  const type = m.itemTypes[it.typeId];
  const [a, b, , d] = front as [Vec3, Vec3, Vec3, Vec3];
  if (!type) return;
  const t = typeTemplate(m, type);
  const p = { ...fullParams(t, type.params), ...it.params };
  // Osa šířky jde na obrazovce vždy zleva doprava, zrcadlený kus obráceně.
  const back = to(b).x < to(a).x !== it.mirrored;
  const at: At = (x, y) => to(sum(mid(a, b, back ? 1 - x : x), a, d, y));
  const key = sourceKey(type.source);
  const seat = it.mount?.kind === 'between' && it.mount.pose === 'seat';
  if (key === 'cushionPanel' && !seat) return paintCushion(ctx, at, p);
  if (!seat && paintPart(ctx, at, m, key, p, { x: far(a, b), y: far(a, d) })) return;
  ctx.beginPath();
  ringPath(ctx, front.map(to));
  fillStroke(ctx);
}

/** Bod posunutý o díl hrany a–d. */
const sum = (p: Vec3, a: Vec3, d: Vec3, y: number): Vec3 => ({
  x: p.x + (d.x - a.x) * y,
  y: p.y + (d.y - a.y) * y,
  z: p.z + (d.z - a.z) * y,
});
