// Oblasti pohledů (navrh-pdf-podklad 4.4, PM2): shluky kresby oddělené mezerou, popisky se jen přidávají.
// Drobné shluky značek (šipka pohledu „02“, kroužek s číslem) patří k nejbližší oblasti; největší osamělý
// text listu je titul listu, ne oblast; samotný nadpis pohledu dál od kresby patří nejbližšímu pohledu. Druh z titulku podle slovníku (region-words.ts); oblast bez titulku,
// ve které leží značky jiných pohledů, je půdorys. Rozbor jen navrhuje – oblast, druh i měřítko volí AI.
import { pushAll } from '../geometry/long-list.ts';
import { inRect, itemBox, rectCenter, rectGap } from './bbox.ts';
import { layerRole } from './layers.ts';
import { groupItems, groupRect, type Group } from './region-groups.ts';
import { splitByTitles } from './region-split.ts';
import {
  isMarkText,
  kindOfText,
  markCode,
  plainText,
  REF_REGION_WORDS,
  type RefRegionKind,
} from './region-words.ts';
import type { RefItem, RefSheet, RefRect } from './types.ts';

export type { RefRegionKind } from './region-words.ts';

export interface RefRegion {
  readonly id: string;
  readonly rect: RefRect;
  readonly kind: RefRegionKind;
  readonly title: string | null;
  readonly items: number;
  readonly texts: number;
  /** Značky v oblasti („01“, „A“) – u půdorysu odkazy na pohledy a řezy. */
  readonly marks: readonly string[];
  /** Id položek oblasti (pro dotaz; do přehledu se nevypisují). */
  readonly members: readonly number[];
}

/** Rozvržení listu: oblasti a texty listu mimo oblasti (titul listu). */
export interface RefLayout {
  readonly regions: RefRegion[];
  readonly sheetTexts: string[];
}

/** Mezera mezi pohledy (mm papíru) a podíl stránky, nad který je položka rámeček. */
export const REGION_GAP = 6;
const FRAME_SHARE = 0.6;
/** Značka: položky nejvýš 10 mm, shluk nejvýš 20 mm na šířku nebo výšku, nejvýš 3 texty. */
const MARK_ITEM = 10;
const MARK_SPAN = 20;
const MARK_TEXTS = 3;
const MARK_REACH = 5;
/** O kolik je titul listu vyšší než titulky pohledů. */
const SHEET_TITLE = 1.15;

type Text = Extract<RefItem, { kind: 'text' }>;
type Draft = { members: number[]; rect: RefRect; its: RefItem[]; texts: Text[]; marks: string[] };

function draftOf(g: readonly number[], items: readonly RefItem[], boxes: readonly RefRect[]): Draft {
  const its = g.map((i) => items[i] as RefItem);
  const texts = its.filter((i): i is Text => i.kind === 'text');
  return { members: [...g], rect: groupRect(g, boxes), its, texts, marks: [] };
}

/** Titulek a druh oblasti z textů; bez klíčového slova nejvyšší text, který není značka ani číslo kóty. */
function titleOf(texts: readonly Text[]) {
  const keyed = texts.filter((t) => kindOfText(t.str) !== null);
  const pool = keyed.length
    ? keyed
    : texts.filter((t) => !isMarkText(t.str) && !/^[\d\s.,±+-]+$/.test(t.str));
  const best = [...pool].sort((a, b) => b.height - a.height)[0];
  return { title: best?.str ?? null, kind: best ? kindOfText(best.str) : null, height: best?.height ?? 0 };
}

/** Razítko: většina položek na hladině s rolí „title“, nebo hodně textů v pravém dolním rohu. */
function looksLikeTitle(d: Draft, sheet: RefSheet): boolean {
  const titled = d.its.filter((i) => layerRole(i.layer) === 'title').length;
  if (sheet.sourceLayers && titled > d.its.length / 2) return true;
  const c = rectCenter(d.rect);
  const n = d.texts.length;
  return n >= 5 && n > d.its.length * 0.3 && c.x > sheet.size.w * 0.6 && c.y < sheet.size.h * 0.35;
}

/** Drobný shluk značky nebo osamělý krátký text (ne specifikace ani poznámky). */
function isMarkGroup(g: Group, d: Draft): boolean {
  if (d.texts.length > MARK_TEXTS) return false;
  if (g.textOnly) return !d.texts.some((t) => kindOfText(t.str) !== null);
  const small = d.its.every((it) => {
    const b = itemBox(it);
    return it.kind === 'text' || Math.max(b.x1 - b.x0, b.y1 - b.y0) <= MARK_ITEM;
  });
  return small && Math.min(d.rect.x1 - d.rect.x0, d.rect.y1 - d.rect.y0) <= MARK_SPAN;
}

/** Značky přidá k nejbližší oblasti; vyšší text než titulky pohledů je titul listu. */
function placeMarks(drafts: Draft[], marks: readonly Draft[], sheet: RefSheet, gap: number): string[] {
  const views = drafts.filter((d) => !looksLikeTitle(d, sheet));
  const viewTitle = Math.max(0, ...views.map((d) => titleOf(d.texts).height));
  const sheetTexts: string[] = [];
  for (const m of marks) {
    const tall = Math.max(0, ...m.texts.map((t) => t.height));
    const near = drafts
      .map((d) => ({ d, g: rectGap(m.rect, d.rect) }))
      .filter((x) => x.g <= gap * MARK_REACH)
      .sort((a, b) => a.g - b.g)[0]?.d;
    if (m.texts.length && (tall > viewTitle * SHEET_TITLE || !near)) {
      sheetTexts.push(...[...m.texts].sort((a, b) => a.at.x - b.at.x).map((t) => t.str));
    } else if (near) {
      absorb(near, m);
      near.marks.push(...m.texts.filter((t) => isMarkText(t.str)).map((t) => t.str.trim()));
    }
  }
  return sheetTexts;
}

function absorb(into: Draft, d: Draft) {
  pushAll(into.members, d.members);
  pushAll(into.its, d.its);
  pushAll(into.texts, d.texts);
  pushAll(into.marks, d.marks);
  into.rect = grow(into.rect, d.rect);
}

/** Shluk celý uvnitř obdélníku jiné oblasti (logo, výplň v pohledu) patří k ní. */
function absorbInner(drafts: Draft[]): Draft[] {
  const inside = (a: RefRect, b: RefRect) => a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1;
  const big = [...drafts].sort((a, b) => area(b.rect) - area(a.rect));
  const out: Draft[] = [];
  for (const d of big) {
    const host = out.find((o) => inside(d.rect, o.rect));
    if (host) absorb(host, d);
    else out.push(d);
  }
  return out;
}

/** Druhy oblastí, jejichž nadpis se hledá u kresby (legenda a razítko stojí samy). */
const VIEW_KINDS: ReadonlySet<RefRegionKind> = new Set(['plan', 'elevation', 'section', 'detail']);
const viewKind = (d: Draft) => d.texts.some((t) => VIEW_KINDS.has(kindOfText(t.str) ?? 'unknown'));
const VIEW_ROOTS = REF_REGION_WORDS.filter((w) => VIEW_KINDS.has(w.kind)).flatMap((w) => w.roots);
/** Nadpis pohledu slovem druhu začíná („POHLED 01“); věta poznámky („viz řez A-A“) nadpisem není. */
const isViewTitle = (s: string) => VIEW_ROOTS.some((r) => plainText(s).trim().startsWith(r));

/** Samotný nadpis pohledu dál než mezera oblastí patří nejbližšímu pohledu bez nadpisu (do mezery × 5). */
function attachTitles(drafts: Draft[], sheet: RefSheet, gap: number): Draft[] {
  const textOnly = (d: Draft) => d.its.every((i) => i.kind === 'text');
  const lone = drafts.filter(
    (d) => textOnly(d) && d.texts.length <= 2 && d.texts.some((t) => isViewTitle(t.str)),
  );
  const out = drafts.filter((d) => !lone.includes(d));
  for (const t of lone) {
    const host = out
      .filter((d) => !textOnly(d) && !viewKind(d) && !looksLikeTitle(d, sheet))
      .map((d) => ({ d, g: rectGap(t.rect, d.rect) }))
      .filter((x) => x.g <= gap * MARK_REACH)
      .sort((a, b) => a.g - b.g)[0]?.d;
    if (host) absorb(host, t);
    else out.push(t);
  }
  return out;
}

const area = (r: RefRect) => (r.x1 - r.x0) * (r.y1 - r.y0);

/** Značky oblasti: z připojených shluků značek a texty v kroužku (číslo dílu nebo pohledu). */
function marksOf(d: Draft): string[] {
  const circles = d.its.filter((i): i is Extract<RefItem, { kind: 'circle' }> => i.kind === 'circle');
  const ringed = d.texts.filter((t) => {
    const c = rectCenter(itemBox(t));
    return isMarkText(t.str) && circles.some((k) => Math.hypot(c.x - k.c.x, c.y - k.c.y) < k.r);
  });
  return [...new Set([...d.marks, ...ringed.map((t) => t.str.trim())])].sort();
}

const grow = (a: RefRect, b: RefRect): RefRect => ({
  x0: Math.min(a.x0, b.x0),
  y0: Math.min(a.y0, b.y0),
  x1: Math.max(a.x1, b.x1),
  y1: Math.max(a.y1, b.y1),
});

/** Oblast z návrhu: druh z titulku, razítka nebo ze značek jiných pohledů. */
function regionOf(d: Draft, sheet: RefSheet, codes: ReadonlySet<string>): Omit<RefRegion, 'id'> {
  const t = titleOf(d.texts);
  const marks = marksOf(d);
  let kind: RefRegionKind = looksLikeTitle(d, sheet) ? 'title' : (t.kind ?? 'unknown');
  if (kind === 'unknown' && marks.some((m) => codes.has(m))) kind = 'plan';
  const members = d.its.map((i) => i.id);
  return { rect: d.rect, kind, title: t.title, items: d.its.length, texts: d.texts.length, marks, members };
}

/** Navrhne oblasti listu (R1, R2 … po řádcích shora zleva) a texty listu mimo ně. */
export function sheetLayout(sheet: RefSheet, gap = REGION_GAP): RefLayout {
  const items = sheet.items.filter((it) => {
    const b = itemBox(it);
    return b.x1 - b.x0 < sheet.size.w * FRAME_SHARE && b.y1 - b.y0 < sheet.size.h * FRAME_SHARE;
  });
  const boxes = items.map(itemBox);
  const groups = splitByTitles(groupItems(items, gap), items, gap).filter((g) => g.members.length > 0);
  let drafts: Draft[] = [];
  const marks: Draft[] = [];
  for (const g of groups) {
    const d = draftOf(g.members, items, boxes);
    (isMarkGroup(g, d) ? marks : drafts).push(d);
  }
  const sheetTexts = placeMarks(drafts, marks, sheet, gap);
  drafts = attachTitles(absorbInner(drafts), sheet, gap);
  const codes = new Set(
    drafts.flatMap((d) => {
      const t = titleOf(d.texts);
      const code = t.kind && t.kind !== 'plan' && t.title ? markCode(t.title) : null;
      return code ? [code] : [];
    }),
  );
  const raw = drafts.map((d) => regionOf(d, sheet, codes));
  raw.sort((a, b) => b.rect.y1 - a.rect.y1 || a.rect.x0 - b.rect.x0);
  return { regions: raw.map((r, i) => ({ id: `R${i + 1}`, ...r })), sheetTexts };
}

/** Oblasti listu (bez textů listu). */
export const findRegions = (sheet: RefSheet, gap = REGION_GAP): RefRegion[] =>
  sheetLayout(sheet, gap).regions;

/** Leží položka v oblasti (střed obalu uvnitř)? */
export const inRegion = (it: RefItem, r: RefRect): boolean => inRect(rectCenter(itemBox(it)), r);

const memberSets = new WeakMap<RefRegion, Set<number>>();

/** Patří položka do oblasti? Podle seznamu položek oblasti, jinak podle obdélníku. */
export function regionHas(r: RefRegion, it: RefItem): boolean {
  if (!r.members.length) return inRegion(it, r.rect);
  let set = memberSets.get(r);
  if (!set) memberSets.set(r, (set = new Set(r.members)));
  return set.has(it.id);
}
