// Sokl na nožkách (navrh-nozky 3.1, etapa 1): korpus stojí na rektifikačních nožkách (válec Ø 40), sokl je
// lišta na klipech 50 mm za lícem čel. Nožky nejsou dílce ani ruční kování – poloha a počet z pravidla
// (Cabinet Vision / Häfele AXILO: osa od líce korpusu, od zad a od boku), ruční číslo přepíše pravidlo.
// Řady nožek (rozsah nastavení) jsou data, ne kód.
import { bayFace } from './bay.ts';
import type { LocalBox } from './frame.ts';
import { cabinetSlide, isSlideWing } from './sliding.ts';
import type { Board, Cabinet, CorpusLegs, CorpusParams } from './types.ts';

/** Řada nožek: jmenovitá výška soklu a rozsah nastavení (Häfele AXILO 78, rozšířeno o 150). */
export interface LegSeries {
  readonly nominal: number;
  readonly min: number;
  readonly max: number;
}

export const LEG_SERIES: readonly LegSeries[] = [
  { nominal: 60, min: 53, max: 80 },
  { nominal: 80, min: 70, max: 100 },
  { nominal: 100, min: 90, max: 120 },
  { nominal: 125, min: 115, max: 145 },
  { nominal: 150, min: 140, max: 175 },
];

/** Výchozí hodnoty nožek a lišty (navrh-nozky 3.1). */
export const LEG_DEFAULTS = {
  diameter: 40,
  back: true,
  front: 70,
  rear: 50,
  side: 50,
  setback: 50,
  thickness: 16,
} as const satisfies CorpusLegs;

/** Výchozí výška soklu na nožkách (S4). */
export const LEG_HEIGHT = 100;
/** Výška skříně, od které je skříň vysoká (S11: 4 nožky, nad 600 mm šířky 6). Rozhodl Code. */
export const TALL_CABINET = 1400;
/** Kraj nožky za lícem lišty, která jde kolem boku nebo zad (navrh-nozky S12). */
export const LEG_CLEARANCE = 20;

/** Nejmenší vzdálenost osy nožky od líce lišty: nožka stojí celá za lištou (nález N1-2). */
export const behindRail = (thickness: number, diameter: number): number => thickness + diameter / 2;

export const isLegs = (p: CorpusParams | undefined): p is CorpusParams & { readonly plinthStyle: 'legs' } =>
  p?.plinthStyle === 'legs' && p.plinth > 0;

/** Nastavení nožek s doplněnými výchozími hodnotami. */
export const legsOf = (
  p: CorpusParams,
): CorpusLegs & Required<Omit<CorpusLegs, 'count' | 'clips' | 'series'>> => ({
  ...LEG_DEFAULTS,
  ...p.legs,
});

/** Řada nožek: zvolená, jinak nejbližší jmenovitá, jejíž rozsah výšku obsahuje (null = žádná). */
export function legSeries(height: number, nominal?: number): LegSeries | null {
  if (nominal !== undefined) return LEG_SERIES.find((s) => s.nominal === nominal) ?? null;
  const fit = LEG_SERIES.filter((s) => height >= s.min && height <= s.max);
  const far = (s: LegSeries) => Math.abs(s.nominal - height);
  return fit.reduce<LegSeries | null>((a, b) => (a && far(a) <= far(b) ? a : b), null);
}

/** Počet nožek podle pravidla: spodní 4 / 5 / 6 (hranice 600 / 1000), vysoká 4 / 6 (S11). */
export function autoLegCount(p: CorpusParams): number {
  if (p.height >= TALL_CABINET) return p.width > 600 ? 6 : 4;
  return p.width <= 600 ? 4 : p.width <= 1000 ? 5 : 6;
}

/** Počet nožek: ruční platí, jak je; pravidlo bez zadní řady nechá jen přední nožky. */
export function legCount(p: CorpusParams): number {
  const l = legsOf(p);
  if (l.count !== undefined) return Math.max(2, Math.round(l.count));
  const n = autoLegCount(p);
  return l.back ? n : Math.ceil(n / 2);
}

/** Osa nožky v lokální soustavě skříně (x po čele, y dozadu). */
export interface LegPoint {
  readonly x: number;
  readonly y: number;
  readonly row: 'front' | 'rear';
}

const along = (n: number, x0: number, x1: number): number[] =>
  n <= 1
    ? Array.from({ length: n }, () => (x0 + x1) / 2)
    : Array.from({ length: n }, (_, i) => x0 + ((x1 - x0) * i) / (n - 1));

/**
 * Osa předních nožek od líce korpusu: ruční, jinak 70, a když by nožka stála před lištou (skříň bez naložených
 * čel, větší zapuštění), tak těsně za lištou. `lip` = o kolik jsou čela před lícem korpusu.
 * `rail` = nejmenší odstup lišty od líce čel (vodítka posuvných dveří pod dnem).
 * Pod společným soklem (`shared`) vlastní lišta není – její zapuštění a tloušťka nožku neposunou.
 */
export function legFront(p: CorpusParams, lip: number, shared = false, rail = 0): number {
  const l = legsOf(p);
  if (p.legs?.front !== undefined)
    return rail ? Math.max(p.legs.front, rail + l.diameter / 2 - lip) : p.legs.front;
  const { setback, thickness } = shared ? LEG_DEFAULTS : l;
  return Math.max(LEG_DEFAULTS.front, Math.max(setback, rail) + behindRail(thickness, l.diameter) - lip);
}

/** Totéž pro skříň. */
export const legFrontOf = (c: Cabinet): number =>
  c.corpus
    ? legFront(c.corpus, corpusFace(c) - frontFace(c), !!c.plinthShared, cabinetSlide(c)?.plinthFace)
    : LEG_DEFAULTS.front;

/** Nejmenší odsazení osy od boku a od zad tam, kde kolem skříně jde společný sokl (leg-clear.ts). */
export interface LegClear {
  readonly left?: number;
  readonly right?: number;
  readonly rear?: number;
}

/**
 * Osy nožek; `y0` = líc korpusu (za dvířky), `front` = osa předních od něj. Lichá nožka navíc patří dopředu;
 * úzká skříň je stáhne dovnitř.
 */
export function legPoints(p: CorpusParams, y0: number, front: number, clear: LegClear = {}): LegPoint[] {
  if (!isLegs(p)) return [];
  const l = legsOf(p);
  const n = legCount(p);
  const nf = l.back ? Math.ceil(n / 2) : n;
  const side = (min = 0) => Math.min(Math.max(l.side, min), Math.max(0, (p.width - l.diameter) / 2));
  const [x0, x1] = [side(clear.left), p.width - side(clear.right)];
  const yf = y0 + front;
  const yb = Math.max(yf + l.diameter, p.depth - Math.max(l.rear, clear.rear ?? 0));
  return [
    ...along(nf, x0, x1).map((x) => ({ x, y: yf, row: 'front' as const })),
    ...along(n - nf, x0, x1).map((x) => ({ x, y: yb, row: 'rear' as const })),
  ];
}

/** Líc korpusu skříně (nejpřednější bok), jinak 0. */
export function corpusFace(c: Cabinet): number {
  if (c.corpus?.bay) return bayFace(c);
  const ys = c.boards.filter((b) => b.role === 'carcass' && b.orientation === 'side').map((b) => b.y);
  return ys.length ? Math.min(...ys) : 0;
}

/** Líc čel skříně (i posuvných křídel ze zrcadla a skla), bez čel líc korpusu. */
export function frontFace(c: Cabinet): number {
  const isFace = (b: Board) => b.role === 'door' || b.role === 'drawerFront' || isSlideWing(b);
  const ys = c.boards.filter(isFace).map((b) => b.y);
  return Math.min(corpusFace(c), ...ys);
}

/** Nožky skříně: osy, průměr, výška a řada; null = skříň na nožkách nestojí. */
export interface CabinetLegs {
  readonly points: readonly LegPoint[];
  readonly diameter: number;
  readonly height: number;
  readonly series: LegSeries | null;
}

/** Nožky skříně bez ohledu na okolí; poloha v modelu je cabinetLegs (leg-clear.ts). */
export function legsAt(c: Cabinet, clear: LegClear = {}): CabinetLegs | null {
  const p = c.corpus;
  if (!isLegs(p) || p.bay || c.kind === 'table') return null;
  const l = legsOf(p);
  return {
    points: legPoints(p, corpusFace(c), legFrontOf(c), clear),
    diameter: l.diameter,
    height: p.plinth,
    series: legSeries(p.plinth, l.series),
  };
}

/** Počet klipů na lištu délky `length`: ruční, jinak 2, nad 1000 mm 3 (navrh-nozky 3.1). */
export const clipCount = (length: number, manual?: number): number =>
  Math.max(1, Math.round(manual ?? (length > 1000 ? 3 : 2)));

/**
 * Klipy vlastní lišty (kvádr mezi lištou a osou přední nožky); lišta společného soklu je tu nemá. Klip drží na
 * nožce, takže jich tu je nejvýš tolik co předních nožek; objednává se podle výpisu, kde ruční počet platí celý
 * (`legRows`, RN-92).
 */
export function clipBoxes(c: Cabinet): LocalBox[] {
  const l = legsAt(c);
  const rail = c.boards.find((b) => b.gen === 'plinth');
  const front = l?.points.filter((q) => q.row === 'front') ?? [];
  if (!l || !rail || !front.length) return [];
  const y = rail.y + rail.thickness;
  const n = Math.min(clipCount(rail.length, c.corpus?.legs?.clips), front.length);
  const pick = (i: number) => front[n === 1 ? 0 : Math.round((i * (front.length - 1)) / (n - 1))] as LegPoint;
  return Array.from({ length: n }, (_, i) => pick(i))
    .filter((q) => q.y - y > 1)
    .map((q) => ({ x: q.x - 15, y, z: l.height / 2 - 20, dx: 30, dy: q.y - y, dz: 40 }));
}

/** Rozsah nastavení nožky „90–120“; mimo řady jen výška. */
export const legRange = (l: CabinetLegs): string =>
  l.series ? `${l.series.min}–${l.series.max}` : String(l.height);

export const CLIP_NAME = 'Klip soklu';

/** Řádky výpisu kování skříně na nožkách: nožky podle řady a klipy vlastní lišty. */
export function legRows(c: Cabinet): { name: string; count: number; kind: 'leg' | 'plinthClip' }[] {
  const l = legsAt(c);
  if (!l) return [];
  const rail = c.boards.find((b) => b.gen === 'plinth');
  const clips = rail ? clipCount(rail.length, c.corpus?.legs?.clips) : 0;
  return [
    { name: `Nožka rektifikační ${legRange(l)}`, count: l.points.length, kind: 'leg' },
    ...(clips ? [{ name: CLIP_NAME, count: clips, kind: 'plinthClip' as const }] : []),
  ];
}

/** Nález kontroly soklu s opravou jedním příkazem. */
export interface LegFinding {
  readonly code: 'leg-before-plinth' | 'leg-series' | 'plinth-heights' | 'plinth-locked';
  readonly message: string;
  readonly fix?: { readonly command: string; readonly params: Record<string, unknown> };
}

/** Soklová lišta před nožkami: líc za lícem čel a tloušťka. */
export interface LegRail {
  readonly setback: number;
  readonly thickness: number;
}

/** Lišta skříně: vlastní dílec, jinak nastavení korpusu. */
function ownRail(c: Cabinet, p: CorpusParams): LegRail {
  const rail = c.boards.find((b) => b.gen === 'plinth');
  return rail ? { setback: rail.y - frontFace(c), thickness: rail.thickness } : legsOf(p);
}

/** Kontrola nožek: přední nožka v liště nebo před ní (`shared` = lišta společného soklu) a výška mimo řadu. */
export function legFindings(c: Cabinet, shared?: LegRail): LegFinding[] {
  const l = legsAt(c);
  if (!l || !c.corpus) return [];
  const out: LegFinding[] = [];
  const s = l.series;
  if (!s || l.height < s.min || l.height > s.max)
    out.push({
      code: 'leg-series',
      message: `Výška soklu ${l.height} mm je mimo rozsah ${s ? `řady nožek ${legRange(l)}` : 'řad nožek'}`,
      ...(s && {
        fix: { command: 'cabinet.setCorpus', params: { cabinetId: c.id, legs: { series: 'auto' } } },
      }),
    });
  const face = frontFace(c);
  const rail = shared ?? ownRail(c, c.corpus);
  const need = face + rail.setback + behindRail(rail.thickness, l.diameter);
  const y = corpusFace(c) + legFrontOf(c);
  if (y < need - 0.01)
    out.push({
      code: 'leg-before-plinth',
      message: `Nožka před soklem: osa ${Math.round(y - face)} mm za lícem čel, lišta ${Math.round(rail.setback)} mm`,
      fix: {
        command: 'cabinet.setCorpus',
        params: { cabinetId: c.id, legs: { front: Math.ceil(need - corpusFace(c)) } },
      },
    });
  return out;
}
