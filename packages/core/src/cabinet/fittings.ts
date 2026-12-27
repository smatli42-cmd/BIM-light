// Kování na dílcích skříně (navrh-editor-skrine 7.2 body 1–2, E4b): konzole a skryté kování (trny) police,
// háčky, věšáková lišta a úchyt zrcadla na obkladové desce. Kování není dílec (Rozhodl Code 7.5 / 2): nese
// hostitelský dílec `host`, polohu a počet; tělesa se odvodí jako u úchytek (malé kvádry – pohled, řez, 3D)
// a v legendě je řádek kování. Konzole: 2 ks na polici, další od rozpětí 800 mm, 100 mm od konců.
import { alongAxis, fittingPlace, isTurned } from './fitting-side.ts';
import { boardBox, type LocalBox } from './frame.ts';
import type { Board, Cabinet } from './types.ts';
import { graphicBox, isGraphic } from './graphic.ts';
import type { CabinetGraphic } from './graphic-types.ts';
import { ledBox, ledRowName, type LedFields } from './led.ts';
import { UNDER_INSET, withFrontInset } from './under-inset.ts';
import type { UpholsteryFields } from './upholstery-types.ts';

export const FITTING_KINDS = [
  'bracket',
  'pin',
  'hook',
  'hangerRail',
  'mirrorClip',
  'caster',
  'foot',
  'upholstery',
  'led',
  'base',
  'graphic',
] as const;
export type FittingKind = (typeof FITTING_KINDS)[number];
export const FITTING_NAMES: Readonly<Record<FittingKind, string>> = {
  bracket: 'konzole police',
  pin: 'skryté kování police (trny)',
  hook: 'háček',
  hangerRail: 'věšáková lišta',
  mirrorClip: 'úchyt zrcadla',
  caster: 'kolečko',
  foot: 'nožka',
  upholstery: 'čalounění',
  led: 'LED pásek',
  base: 'podnož',
  graphic: 'grafika',
};
/** Řádek legendy (věšáková lišta s délkou zvlášť). */
const ROW_NAMES: Readonly<Record<FittingKind, string>> = {
  bracket: 'Konzole police',
  pin: 'Skryté kování police (trn Ø 12)',
  hook: 'Háček',
  hangerRail: 'Věšáková lišta',
  mirrorClip: 'Úchyt zrcadla',
  caster: 'Kolečko otočné',
  foot: 'Nožka',
  upholstery: 'Čalounění',
  led: 'LED pásek',
  base: 'Podnož',
  graphic: 'Grafika',
};

/** Kování na dílci `host`; poloha (x, z) v lokální soustavě skříně – x první položky / začátku, z osa. */
export interface CabinetFitting extends UpholsteryFields, LedFields {
  /** Id kování ve skříni (k1, k2…). */
  readonly id: string;
  readonly kind: FittingKind;
  /** Id hostitelského dílce (police, obkladová deska, zrcadlo). */
  readonly host: string;
  /** Počet: konzole a trny chybí = podle rozpětí; háčky v řadě (výchozí 1); úchyty zrcadla (výchozí 4). */
  readonly count?: number;
  /** Typ ze šablony: podpěra police (custom-support.ts; chybí = konzole L), čalounění (upholstery.ts; vždy),
   *  noha z AI (chybí = nožka) a podnož (custom-feet.ts; vždy). */
  readonly typeId?: string;
  /** Háček, lišta: x levého okraje první položky, na boku a příčce y předního okraje; chybí = na střed dílce. */
  readonly x?: number;
  /** Háček, lišta: výška osy; chybí = ve ¾ výšky dílce. */
  readonly z?: number;
  /** Háčky: rozteč os (mm, výchozí 150). */
  readonly spacing?: number;
  /** Věšáková lišta: délka (mm, výchozí 600). */
  readonly length?: number;
  /** Kolečka, nožky (fronta-nalezu-2 PK-7): výška pod dnem (výchozí kolečko 75, nožka 100). */
  readonly height?: number;
  /** Grafika na dílci: piktogram, text nebo logo (graphic.ts); má vždy i `side`. */
  readonly graphic?: CabinetGraphic;
}

/** Odsazení krajní konzole od konce police a největší rozpětí mezi konzolemi bez další konzole. */
export const BRACKET_END = 100;
export const BRACKET_SPAN = 800;
const HOOK_SPACING = 150;
const RAIL_LENGTH = 600;
const HOOK = { w: 14, h: 50, d: 45 };
const BRACKET = { w: 25, arm: 200, leg: 150, t: 5 };

/** Počet konzol (trnů) police podle délky: 2, další od rozpětí 800 mm. */
export function autoSupports(length: number): number {
  const free = Math.max(0, length - 2 * BRACKET_END);
  return Math.max(2, Math.ceil(free / BRACKET_SPAN) + 1);
}

/** Osy podpor podél police (lokální x): krajní 100 mm od konců, ostatní rovnoměrně. */
export function supportXs(k: LocalBox, count: number): number[] {
  const end = Math.min(BRACKET_END, k.dx / 4);
  if (count <= 1) return [k.x + k.dx / 2];
  const step = (k.dx - 2 * end) / (count - 1);
  return Array.from({ length: count }, (_, i) => k.x + end + step * i);
}

export interface FittingItem {
  readonly fittingId: string;
  readonly kind: FittingKind;
  readonly index: number;
  /** Kvádry jedné položky (konzole = rameno + noha). */
  readonly boxes: readonly LocalBox[];
}

/** Počet konzol nebo trnů na polici: zadaný, jinak podle délky. */
export const supportCount = (f: Pick<CabinetFitting, 'count'>, k: LocalBox): number =>
  Math.max(1, Math.round(f.count ?? autoSupports(k.dx)));

const nOf = (f: CabinetFitting, k: LocalBox) =>
  Math.max(
    1,
    Math.round(f.count ?? (f.kind === 'mirrorClip' ? 4 : f.kind === 'hook' ? 1 : autoSupports(k.dx))),
  );

/** Konzole pod polici u zadní hrany (L: rameno pod deskou, noha na stěně); trn uvnitř desky. */
function supportBoxes(f: CabinetFitting, k: LocalBox): LocalBox[][] {
  return supportXs(k, nOf(f, k)).map((xc) => {
    if (f.kind === 'pin') {
      const len = Math.max(20, k.dy * 0.7);
      return [{ x: xc - 6, y: k.y + k.dy - len, z: k.z + k.dz / 2 - 6, dx: 12, dy: len, dz: 12 }];
    }
    const arm = Math.min(BRACKET.arm, k.dy - 20);
    const x = xc - BRACKET.w / 2;
    const back = k.y + k.dy;
    return [
      { x, y: back - arm, z: k.z - BRACKET.t, dx: BRACKET.w, dy: arm, dz: BRACKET.t },
      { x, y: back - BRACKET.t, z: k.z - BRACKET.leg, dx: BRACKET.w, dy: BRACKET.t, dz: BRACKET.leg },
    ];
  });
}

/** Háčky v řadě na líci dílce (líc = přední strana kvádru, y nejmenší). */
function hookBoxes(f: CabinetFitting, k: LocalBox): LocalBox[][] {
  const n = nOf(f, k);
  const sp = f.spacing ?? HOOK_SPACING;
  const x0 = f.x ?? k.x + (k.dx - (n - 1) * sp - HOOK.w) / 2;
  const zc = f.z ?? k.z + k.dz * 0.75;
  return Array.from({ length: n }, (_, i) => [
    { x: x0 + i * sp, y: k.y - HOOK.d, z: zc - HOOK.h / 2, dx: HOOK.w, dy: HOOK.d, dz: HOOK.h },
  ]);
}

function railBoxes(f: CabinetFitting, k: LocalBox): LocalBox[][] {
  const len = Math.min(f.length ?? RAIL_LENGTH, k.dx);
  const x = f.x ?? k.x + (k.dx - len) / 2;
  const zc = f.z ?? k.z + k.dz * 0.75;
  return [[{ x, y: k.y - 30, z: zc - 20, dx: len, dy: 30, dz: 40 }]];
}

/** Úchyty zrcadla: 2 = dole, 4 = v rozích, víc = rohy a středy stran. */
function clipBoxes(f: CabinetFitting, k: LocalBox): LocalBox[][] {
  const n = nOf(f, k);
  const s = 20;
  const at = (x: number, z: number) => [{ x: x - s / 2, y: k.y - 6, z: z - s / 2, dx: s, dy: 6, dz: s }];
  const [x0, x1, z0, z1] = [k.x + 60, k.x + k.dx - 60, k.z, k.z + k.dz];
  const pts: [number, number][] = [
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1],
    [k.x, k.z + k.dz / 2],
    [k.x + k.dx, k.z + k.dz / 2],
  ];
  return pts.slice(0, Math.min(n, pts.length)).map(([x, z]) => at(x, z));
}

/** Kolečka / nožky pod deskou (dno kontejneru): 4 v rozích (`inset` od hran), 6 = i uprostřed předku a zadku. */
function underBoxes(f: CabinetFitting, k: LocalBox): LocalBox[][] {
  const n = Math.max(1, Math.round(f.count ?? 4));
  const h = f.height ?? (f.kind === 'caster' ? 75 : 100);
  const e = (v: number | undefined, room: number) => Math.min(v ?? UNDER_INSET, room / 2);
  const at = f.inset ?? {};
  const xs = [k.x + e(at.left, k.dx), k.x + k.dx - e(at.right, k.dx), k.x + k.dx / 2];
  const ys = [k.y + e(at.bottom, k.dy), k.y + k.dy - e(at.top, k.dy)];
  const pts: [number, number][] = [
    [xs[0] ?? 0, ys[0] ?? 0],
    [xs[1] ?? 0, ys[0] ?? 0],
    [xs[0] ?? 0, ys[1] ?? 0],
    [xs[1] ?? 0, ys[1] ?? 0],
    [xs[2] ?? 0, ys[0] ?? 0],
    [xs[2] ?? 0, ys[1] ?? 0],
  ];
  const box = (x: number, y: number, w: number, d: number, z: number, dz: number): LocalBox => ({
    ...{ x: x - w / 2, y: y - d / 2, z, dx: w, dy: d, dz },
  });
  return pts
    .slice(0, Math.min(n, pts.length))
    .map(([x, y]) =>
      f.kind === 'foot'
        ? [box(x, y, 40, 40, k.z - h, h)]
        : [box(x, y, 60, 60, k.z - 5, 5), box(x, y, 25, 50, k.z - h, h - 5)],
    );
}

/** Položky jednoho kování (prázdné, když hostitel chybí; vlastní podpěru dává custom-parts.ts). */
export function fittingBoxes(c: Cabinet, f: CabinetFitting): LocalBox[][] {
  const host = c.boards.find((b) => b.id === f.host);
  if (!host || f.typeId) return [];
  if (f.kind === 'led') return [[ledBox(c, host, f)]];
  if (f.kind === 'graphic') return isGraphic(f) ? [[graphicBox(host, f)]] : [];
  if (f.kind === 'base') return [];
  if (isTurned(c, f)) return turnedBoxes(c, f, host);
  return plainBoxes(withFrontInset(c, f), boardBox(host));
}

/** Položky na přední ploše kvádru `k` (konzole a trny u jeho zadní hrany). */
function plainBoxes(f: CabinetFitting, k: LocalBox): LocalBox[][] {
  if (f.kind === 'bracket' || f.kind === 'pin') return supportBoxes(f, k);
  if (f.kind === 'hook') return hookBoxes(f, k);
  if (f.kind === 'hangerRail') return railBoxes(f, k);
  if (f.kind === 'caster' || f.kind === 'foot') return underBoxes(f, k);
  return clipBoxes(f, k);
}

/** Položky na zvolené straně desky: `x` je menší okraj řady podél plochy, řada bez rozteče se na úzký bok vejde. */
function turnedBoxes(c: Cabinet, f: CabinetFitting, host: Board): LocalBox[][] {
  const at = fittingPlace(c, host, f);
  const { x, ...free } = f;
  const n = nOf(f, at.box);
  const fit = Math.floor((at.box.dx - 2 * HOOK.w) / Math.max(1, n - 1));
  const own = f.spacing === undefined && fit < HOOK_SPACING ? { ...free, spacing: Math.max(20, fit) } : free;
  const boxes = plainBoxes(own, at.box).map((bs) => bs.map(at.back));
  if (at.reversed) boxes.reverse();
  if (x === undefined || (f.kind !== 'hook' && f.kind !== 'hangerRail') || !boxes.length) return boxes;
  const axis = alongAxis(host);
  const move = x - itemBox(boxes.flat())[axis];
  return boxes.map((bs) => bs.map((k) => ({ ...k, [axis]: k[axis] + move })));
}

/** Všechny položky kování skříně s vlastním tělesem (grafika je jen kresba na desce). */
export function fittingItems(c: Cabinet): FittingItem[] {
  return (c.fittings ?? [])
    .filter((f) => f.kind !== 'graphic')
    .flatMap((f) =>
      fittingBoxes(c, f).map((boxes, index) => ({ fittingId: f.id, kind: f.kind, index, boxes })),
    );
}

/** Obálka položky (výběr a tah v editoru). */
export function itemBox(boxes: readonly LocalBox[]): LocalBox {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const z = Math.min(...boxes.map((b) => b.z));
  const hi = (f: (b: LocalBox) => number) => Math.max(...boxes.map(f));
  return {
    x,
    y,
    z,
    dx: hi((b) => b.x + b.dx) - x,
    dy: hi((b) => b.y + b.dy) - y,
    dz: hi((b) => b.z + b.dz) - z,
  };
}

/** Řádky kování do legendy: stejné kování (druh, délka lišty) sečtené. */
export function fittingRows(
  c: Cabinet,
): { name: string; kind: FittingKind; length: number; count: number }[] {
  const rows = new Map<string, { name: string; kind: FittingKind; length: number; count: number }>();
  for (const f of c.fittings ?? []) {
    if (f.kind === 'graphic') continue;
    const items = fittingBoxes(c, f);
    const n = items.length;
    if (!n) continue;
    // Lišta na boku a příčce leží podél hloubky skříně, LED pásek i na výšku.
    const long = f.kind === 'hangerRail' || f.kind === 'led' ? items[0]?.[0] : undefined;
    const length = long ? Math.round(Math.max(long.dx, long.dy, long.dz)) : 0;
    const key = `${f.kind}|${length}|${!!f.recessed}`;
    const name =
      f.kind === 'led'
        ? ledRowName(f, length)
        : f.kind === 'hangerRail'
          ? `Věšáková lišta ${length} mm`
          : ROW_NAMES[f.kind];
    rows.set(key, { name, kind: f.kind, length, count: (rows.get(key)?.count ?? 0) + n });
  }
  return [...rows.values()];
}

/** Další volné id kování (k1, k2…). */
export const nextFittingId = (fs: readonly Pick<CabinetFitting, 'id'>[] = []) =>
  `k${Math.max(0, ...fs.map((f) => Number(f.id.replace(/^k/, '')) || 0)) + 1}`;

/** Id kování ve výběru editoru (`fit:<id>`). */
export const FITTING_PREFIX = 'fit:';
export const isFittingId = (id: string) => id.startsWith(FITTING_PREFIX);

/** Id tělesa kvádru `j` položky (`fit:k1:0`, druhý kvádr `fit:k1:0.1`). */
export const fittingSolidId = (it: Pick<FittingItem, 'fittingId' | 'index'>, j: number): string =>
  `${FITTING_PREFIX}${it.fittingId}:${it.index}${j ? `.${j}` : ''}`;

/** Id výběru kování z klíče tělesa (`fit:k1:0.1` → `fit:k1`). */
export const fittingPickId = (solidId: string) => solidId.split(':').slice(0, 2).join(':');

/** Obálka celého kování podle id výběru `fit:<id>` (null = kování už není). */
export function fittingBox(c: Cabinet, pickId: string): LocalBox | null {
  const f = c.fittings?.find((x) => FITTING_PREFIX + x.id === pickId);
  const boxes = f ? fittingBoxes(c, f).flat() : [];
  return boxes.length ? itemBox(boxes) : null;
}
