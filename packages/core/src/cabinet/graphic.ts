// Výpočet grafiky na dílci (atyp A6): plocha desky viděná zepředu, obdélník grafiky na ní a převod kresby do prostoru.
// Z jednoho výpočtu bere 3D, výkres, výpis, IFC i přichycení při umístění.
import {
  assetFine,
  SYMBOLS,
  symbolArt,
  textArt,
  type Art,
  type Asset,
  type PngAsset,
} from '../asset/index.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { mixColor } from '../material/colors.ts';
import type { Model } from '../model/types.ts';
import type { CabinetFitting } from './fittings.ts';
import { boardBox, cabinetBox, type LocalBox } from './frame.ts';
import {
  TECHNIQUES,
  TEXT_COLOR,
  type CabinetGraphic,
  type GraphicAt,
  type GraphicSource,
} from './graphic-types.ts';
import type { Board, Cabinet } from './types.ts';
import { sidesOf } from './upholstery-side.ts';
import { UPHOLSTERY_SIDES, type UpholsterySide } from './upholstery-types.ts';

export type GraphicFitting = CabinetFitting & {
  readonly graphic: CabinetGraphic;
  readonly side: UpholsterySide;
};
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const KEY = { symbol: 'symbol', text: 'text', asset: 'assetId' } as const;

/** Grafika s čitelnými údaji; poškozený záznam v souboru projektu se nekreslí a hlásí ho kontrola (základ 35). */
export function isGraphic(f: CabinetFitting): f is GraphicFitting {
  if (f.kind !== 'graphic') return false;
  const g = f.graphic as { readonly [K in keyof CabinetGraphic]?: unknown } | undefined;
  const [at, s] = [g?.at as Partial<GraphicAt> | undefined, g?.source as Record<string, unknown> | undefined];
  const key = Object.hasOwn(KEY, String(s?.['kind'])) && KEY[s?.['kind'] as GraphicSource['kind']];
  return (
    !!key &&
    typeof s?.[key] === 'string' &&
    (key !== 'symbol' || Object.hasOwn(SYMBOLS, s[key])) &&
    Object.hasOwn(TECHNIQUES, String(g?.technique)) &&
    UPHOLSTERY_SIDES.includes(f.side as UpholsterySide) &&
    [g?.width, g?.height].every((v) => num(v) && v > 0) &&
    [at?.x?.mm, at?.y?.mm, g?.angle ?? 0, g?.depth ?? 0].every(num)
  );
}

/** Strany pro grafiku: nejdřív líc a rub, pak hrany. */
export const graphicSides = (b: Pick<Board, 'orientation'>): readonly UpholsterySide[] => [
  ...sidesOf(b),
  ...UPHOLSTERY_SIDES.filter((s) => !sidesOf(b).includes(s)),
];

/** Výchozí plocha: police a deska nahoře, čelo a záda zepředu, bok zvenku, čelní deska vzadu (pult) k návštěvníkovi. */
export function outerGraphicSide(c: Cabinet, b: Board): UpholsterySide {
  const [k, all] = [boardBox(b), cabinetBox(c)];
  if (b.orientation === 'front' && b.role !== 'back' && k.y + k.dy / 2 > all.y + all.dy / 2) return 'back';
  if (b.orientation !== 'side') return sidesOf(b)[0] as UpholsterySide;
  return k.x + k.dx / 2 >= all.x + all.dx / 2 ? 'right' : 'left';
}

/** Plocha desky při pohledu na ni zvenku: levý spodní roh a osy v soustavě skříně. */
export interface BoardFace {
  readonly origin: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly out: Vec3;
  readonly w: number;
  readonly h: number;
}
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const [X, Y, Z] = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)];
const neg = (a: Vec3): Vec3 => v(-a.x, -a.y, -a.z);

export function boardFace(b: Board, side: UpholsterySide): BoardFace {
  const k = boardBox(b);
  const [x1, y1, z1] = [k.x + k.dx, k.y + k.dy, k.z + k.dz];
  switch (side) {
    case 'front':
      return { origin: v(k.x, k.y, k.z), right: X, up: Z, out: neg(Y), w: k.dx, h: k.dz };
    case 'back':
      return { origin: v(x1, y1, k.z), right: neg(X), up: Z, out: Y, w: k.dx, h: k.dz };
    case 'left':
      return { origin: v(k.x, y1, k.z), right: neg(Y), up: Z, out: neg(X), w: k.dy, h: k.dz };
    case 'right':
      return { origin: v(x1, k.y, k.z), right: Y, up: Z, out: X, w: k.dy, h: k.dz };
    case 'top':
      return { origin: v(k.x, k.y, z1), right: X, up: Y, out: Z, w: k.dx, h: k.dy };
    case 'bottom':
      return { origin: v(k.x, y1, k.z), right: X, up: neg(Y), out: neg(Z), w: k.dx, h: k.dy };
  }
}

/** Bod (x doprava, y nahoru, out před plochu) v soustavě skříně. */
export const onFacePoint = (f: BoardFace, p: Vec2, out = 0): Vec3 => ({
  x: f.origin.x + f.right.x * p.x + f.up.x * p.y + f.out.x * out,
  y: f.origin.y + f.right.y * p.x + f.up.y * p.y + f.out.y * out,
  z: f.origin.z + f.right.z * p.x + f.up.z * p.y + f.out.z * out,
});

/** Bod skříně na ploše (x doprava, y nahoru). */
export function toFacePoint(f: BoardFace, p: Vec3): Vec2 {
  const d = v(p.x - f.origin.x, p.y - f.origin.y, p.z - f.origin.z);
  const dot = (a: Vec3) => a.x * d.x + a.y * d.y + a.z * d.z;
  return { x: dot(f.right), y: dot(f.up) };
}

/** Obal natočené grafiky. */
export function graphicExtent(g: Pick<CabinetGraphic, 'width' | 'height' | 'angle'>): {
  w: number;
  h: number;
} {
  const a = ((g.angle ?? 0) * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  return { w: g.width * c + g.height * s, h: g.width * s + g.height * c };
}

const axis = (from: string, mm: number, size: number, own: number) =>
  from === 'center'
    ? size / 2 + mm
    : from === 'left' || from === 'bottom'
      ? mm + own / 2
      : size - mm - own / 2;

/** Střed grafiky na ploše w × h. */
export function graphicCentre(f: Pick<BoardFace, 'w' | 'h'>, g: CabinetGraphic): Vec2 {
  const e = graphicExtent(g);
  return { x: axis(g.at.x.from, g.at.x.mm, f.w, e.w), y: axis(g.at.y.from, g.at.y.mm, f.h, e.h) };
}

const r1 = (n: number) => Math.round(n * 10) / 10 + 0;

/**
 * Uložená poloha ze středu: na ose plochy od středu, u pravé a spodní hrany od ní, jinak zleva a shora; kótu od pravé
 * nebo spodní hrany (`was`) si posunutá grafika nechá.
 */
export function atFromCentre(
  f: Pick<BoardFace, 'w' | 'h'>,
  e: { w: number; h: number },
  c: Vec2,
  was?: GraphicAt,
): GraphicAt {
  const [left, right] = [c.x - e.w / 2, f.w - c.x - e.w / 2];
  const [bottom, top] = [c.y - e.h / 2, f.h - c.y - e.h / 2];
  const near = (n: number) => Math.abs(n) < 0.06;
  return {
    x: near(c.x - f.w / 2)
      ? { from: 'center', mm: 0 }
      : near(right) || (was?.x.from === 'right' && !near(left))
        ? { from: 'right', mm: near(right) ? 0 : r1(right) }
        : { from: 'left', mm: r1(left) },
    y: near(c.y - f.h / 2)
      ? { from: 'center', mm: 0 }
      : near(bottom) || (was?.y.from === 'bottom' && !near(top))
        ? { from: 'bottom', mm: near(bottom) ? 0 : r1(bottom) }
        : { from: 'top', mm: r1(top) },
  };
}

/** Vzdálenosti krajů grafiky od hran plochy při pohledu na ni. */
export function graphicEdges(f: Pick<BoardFace, 'w' | 'h'>, g: CabinetGraphic) {
  const [c, e] = [graphicCentre(f, g), graphicExtent(g)];
  return {
    left: r1(c.x - e.w / 2),
    right: r1(f.w - c.x - e.w / 2),
    bottom: r1(c.y - e.h / 2),
    top: r1(f.h - c.y - e.h / 2),
  };
}

/** Co grafika ukazuje: kresba, obrázek, nebo nic (chybějící či poškozený soubor = rámeček s křížkem). */
export interface GraphicPicture {
  readonly art: Art | null;
  readonly png: PngAsset | null;
}
export function graphicPicture(m: Pick<Model, 'assets'>, s: GraphicSource): GraphicPicture {
  if (s.kind === 'symbol') return { art: SYMBOLS[s.symbol] ? symbolArt(s.symbol) : null, png: null };
  if (s.kind === 'text') return { art: textArt(String(s.text ?? '')), png: null };
  const a: Asset | undefined = m.assets?.[s.assetId];
  if (!a || !assetFine(a)) return { art: null, png: null };
  return a.kind === 'png' ? { art: null, png: a } : { art: a, png: null };
}

/** Poměr výšky k šířce podle zdroje; null = soubor chybí. */
export function graphicRatio(m: Pick<Model, 'assets'>, s: GraphicSource): number | null {
  const p = graphicPicture(m, s);
  const k = p.art ?? p.png;
  return k && k.width > 0 ? k.height / k.width : null;
}

/** Barva plochy kresby; `body` = barva desky (gravura a frézování jsou její stín). */
export function inkOf(g: CabinetGraphic, own: string, body: string): string {
  if (!TECHNIQUES[g.technique]?.color) return mixColor(body, 0, g.technique === 'mill' ? 0.45 : 0.32);
  return g.color ?? (g.source.kind === 'text' ? TEXT_COLOR : own);
}

/** Hloubka do desky, u nalepených písmen tloušťka; bez hloubky 0. */
export const graphicDepth = (g: CabinetGraphic): number => g.depth ?? TECHNIQUES[g.technique]?.depth ?? 0;

/** Bod kresby (jednotky zdroje) na ploše desky. */
export function artToFace(f: BoardFace, g: CabinetGraphic, size: { width: number; height: number }) {
  const c = graphicCentre(f, g);
  const a = ((g.angle ?? 0) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const [kx, ky] = [g.width / size.width, g.height / size.height];
  return (p: Vec2): Vec2 => {
    const [x, y] = [p.x * kx - g.width / 2, p.y * ky - g.height / 2];
    return { x: c.x + x * cos - y * sin, y: c.y + x * sin + y * cos };
  };
}

/** Tenký kvádr grafiky na desce (výběr, rámeček). */
export function graphicBox(b: Board, f: GraphicFitting): LocalBox {
  const face = boardFace(b, f.side);
  const [c, e] = [graphicCentre(face, f.graphic), graphicExtent(f.graphic)];
  const ps = [0, 1].flatMap((out) =>
    [-1, 1].map((s) => onFacePoint(face, { x: c.x + (s * e.w) / 2, y: c.y + (s * e.h) / 2 }, out)),
  );
  const lo = (k: 'x' | 'y' | 'z') => Math.min(...ps.map((p) => p[k]));
  const len = (k: 'x' | 'y' | 'z') => Math.max(...ps.map((p) => p[k])) - lo(k);
  return { x: lo('x'), y: lo('y'), z: lo('z'), dx: len('x'), dy: len('y'), dz: len('z') };
}

/** Text má rámec podle velkých písmen; háčky a dolní tahy z něj vyčnívají a na desku se musí vejít také. */
function marksOut(f: BoardFace, g: CabinetGraphic, art: Art): boolean {
  const ys = art.shapes.flatMap((s) => (s.rings[0] ?? []).filter((_, i) => i % 2));
  const to = artToFace(f, g, art);
  return [Math.min(...ys), Math.max(...ys)].some((y) =>
    [0, art.width].some((x) => {
      const q = to({ x, y });
      return Math.min(q.x, q.y, f.w - q.x, f.h - q.y) < -0.5;
    }),
  );
}

/** Proč takhle grafika na desce nejde; null = v pořádku. */
export function graphicProblem(
  m: Pick<Model, 'assets'>,
  b: Board,
  side: UpholsterySide,
  g: CabinetGraphic,
): string | null {
  const rule = TECHNIQUES[g.technique];
  const p = graphicPicture(m, g.source);
  if (!p.art && !p.png) return 'Soubor grafiky chybí nebo je poškozený. Nahrajte ho znovu.';
  if (p.art && !p.art.shapes.length) return 'Napište text grafiky.';
  if (p.png && !rule.picture)
    return `Z obrázku PNG ${rule.name} udělat nejde, chybí mu obrysy. Nahrajte logo jako SVG, nebo zvolte potisk.`;
  const f = boardFace(b, side);
  const e = graphicEdges(f, g);
  if (Math.min(e.left, e.right, e.bottom, e.top) < -0.5)
    return `Grafika přesahuje desku (plocha ${Math.round(f.w)} × ${Math.round(f.h)} mm). Zmenšete ji nebo posuňte.`;
  if (p.art && g.source.kind === 'text' && marksOut(f, g, p.art))
    return 'Háčky nebo dolní tahy písmen přesahují desku. Text zmenšete nebo posuňte od kraje.';
  const wide = sidesOf(b).includes(side);
  if (rule.depth && g.technique !== 'lettering' && wide && graphicDepth(g) >= b.thickness)
    return `Hloubka ${graphicDepth(g)} mm by prošla deskou tloušťky ${b.thickness} mm.`;
  if ((b.role === 'glass' || b.role === 'mirror') && g.technique === 'mill')
    return 'Sklo a zrcadlo frézovat nejde. Zvolte gravuru, potisk nebo nálepku.';
  return null;
}

/** Grafiky skříně s hostitelskou deskou. */
export const graphicsOf = (c: Pick<Cabinet, 'fittings' | 'boards'>): { f: GraphicFitting; b: Board }[] =>
  (c.fittings ?? []).flatMap((f) => {
    const b = isGraphic(f) && c.boards.find((x) => x.id === f.host);
    return b ? [{ f: f as GraphicFitting, b }] : [];
  });

const FLIP: Partial<Record<UpholsterySide, UpholsterySide>> = { left: 'right', right: 'left' };
const SWAP = { left: 'right', right: 'left', center: 'center' } as const;

/** Grafika v zrcadle: přesune se na zrcadlové místo, ale kresba a text se nepřevrátí. */
export function mirroredGraphic(f: GraphicFitting): GraphicFitting {
  const { x, y } = f.graphic.at;
  const at: GraphicAt = { x: { from: SWAP[x.from], mm: x.from === 'center' ? -x.mm + 0 : x.mm }, y };
  const { angle, ...g } = f.graphic;
  return { ...f, side: FLIP[f.side] ?? f.side, graphic: { ...g, at, ...(angle && { angle: -angle }) } };
}
