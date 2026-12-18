// Kóty a měřítko oblasti pro AI (navrh-pdf-podklad 5, pdf_dims, PM2): souhrn „1:25 z kót · 12 souhlasí,
// 1 nesouhlasí (D7 o 50 mm)“, kandidáti s důkazy, kóty s id a nesouhlasící kóty jako otázky. S rámcem se
// ověřuje měřítkem rámce a polohy jsou v souřadnicích rámce.
import { findDims, type RefDimRaw } from './dims.ts';
import { framePoint, type RefFrame } from './frame.ts';
import { regionHas, type RefLayout, type RefRegion } from './regions.ts';
import { checkable, dimCheck, resolveMeasured, scaleCandidates, type RefScaleCandidate } from './scale.ts';
import type { RefItem, RefSheet } from './types.ts';

export interface RefDimOut {
  readonly id: string;
  readonly value: number;
  readonly kind?: string;
  /** Id textu a kótovací čáry v listu. */
  readonly text: number;
  readonly line: number | null;
  /** Vzdálenost značek v mm papíru, skutečná délka a rozdíl (číslo − skutečnost) při zvoleném měřítku. */
  readonly measured: number | null;
  readonly real?: number;
  readonly diff?: number;
  readonly ok: boolean | null;
  readonly at: readonly [number, number];
  readonly flags?: readonly string[];
  /** Přilehlá hrana kresby: id a skutečná délka. */
  readonly edge?: { readonly id: number; readonly length: number };
}

export interface RefScaleReport {
  readonly region: string | null;
  readonly scale: number | null;
  readonly source: 'kóty' | 'text' | 'rámec' | null;
  readonly agree: number;
  readonly total: number;
  readonly summary: string;
  readonly candidates: readonly RefScaleCandidate[];
  readonly dims: readonly RefDimOut[];
  readonly questions: readonly {
    readonly id: string;
    readonly text: string;
    readonly at: readonly [number, number];
  }[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const r1 = (x: number) => Math.round(x * 10) / 10;
/** Číslo s mezerou mezi tisíci („2 050“). */
export const mm = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function dimOut(raw: RefDimRaw, id: string, scale: number | null, frame?: RefFrame): RefDimOut {
  const p = frame ? framePoint(frame, raw.at) : raw.at;
  const usable = scale && raw.measured !== null && !raw.flags.includes('noMarks');
  const res = usable ? resolveMeasured(raw as RefDimRaw & { measured: number }, scale) : null;
  const d = res?.shifted
    ? { ...raw, measured: res.measured, flags: [...raw.flags, 'shifted'], edge: undefined }
    : raw;
  const check = res && scale ? dimCheck(d.value, res.measured, scale) : null;
  return {
    id,
    value: d.value,
    ...(d.kind !== 'linear' ? { kind: d.kind } : {}),
    text: d.text.id,
    line: d.line,
    measured: d.measured === null ? null : r2(d.measured),
    ...(check && d.measured !== null
      ? { real: r1(d.measured * (scale as number)), diff: r1(check.diff) }
      : {}),
    ok: check ? check.ok : null,
    at: [r1(p.x), r1(p.y)],
    ...(d.flags.length ? { flags: d.flags } : {}),
    ...(d.edge && scale ? { edge: { id: d.edge.item, length: r1(d.edge.length * scale) } } : {}),
  };
}

function summaryOf(scale: number | null, source: RefScaleReport['source'], dims: readonly RefDimOut[]) {
  if (!scale)
    return dims.length
      ? 'měřítko neznámé: kóty bez značek a bez textu 1:xx'
      : 'měřítko neznámé: oblast nemá kóty ani text 1:xx';
  const ok = dims.filter((d) => d.ok === true).length;
  const bad = dims.filter((d) => d.ok === false);
  const worst = bad.slice(0, 3).map((d) => `${d.id} o ${mm(Math.abs(d.diff ?? 0))} mm`);
  const tail = bad.length
    ? `, ${bad.length} nesouhlasí (${worst.join(', ')}${bad.length > 3 ? ', …' : ''})`
    : '';
  return `1:${scale} z ${source === 'kóty' ? 'kót' : source === 'text' ? 'textu' : 'rámce'} · ${ok} souhlasí${tail}`;
}

/** Kóty a měřítko jedné skupiny kót (oblast nebo celý list). */
export function dimReport(
  raw: readonly RefDimRaw[],
  ctx: { region: string | null; texts: readonly string[]; sheetTexts: readonly string[]; frame?: RefFrame },
): RefScaleReport {
  const sorted = [...raw].sort((a, b) => b.at.y - a.at.y || a.at.x - b.at.x);
  const candidates = scaleCandidates(sorted, ctx.texts, ctx.sheetTexts);
  const best = candidates[0];
  const scale = ctx.frame ? ctx.frame.scale : (best?.scale ?? null);
  const source = ctx.frame ? 'rámec' : !best ? null : best.agree ? 'kóty' : 'text';
  const dims = sorted.map((d, i) => dimOut(d, `D${i + 1}`, scale, ctx.frame));
  const questions = dims
    .filter((d) => d.ok === false)
    .map((d) => ({
      id: d.id,
      text: `kóta ${mm(d.value)} měří ${mm(d.real ?? 0)} při 1:${scale} (rozdíl ${mm(d.diff ?? 0)} mm)`,
      at: d.at,
    }));
  return {
    region: ctx.region,
    scale,
    source,
    agree: dims.filter((d) => d.ok === true).length,
    total: checkable(sorted).length,
    summary: summaryOf(scale, source, dims),
    candidates,
    dims,
    questions,
  };
}

const textsOf = (items: readonly RefItem[]) => items.flatMap((i) => (i.kind === 'text' ? [i.str] : []));

/** Kóty a měřítko každé oblasti listu (titulní a legendy se přeskočí); texty razítka jsou slabší důkaz. */
export function sheetDims(
  sheet: RefSheet,
  layout: RefLayout,
  frame?: RefFrame,
  only?: RefRegion,
): RefScaleReport[] {
  const all = findDims(sheet);
  const titled = layout.regions.filter((r) => r.kind === 'title');
  const sheetTexts = [
    ...layout.sheetTexts,
    ...textsOf(sheet.items.filter((i) => titled.some((r) => regionHas(r, i)))),
  ];
  const views = only ? [only] : layout.regions.filter((r) => r.kind !== 'title' && r.kind !== 'legend');
  return views.map((r) => {
    const texts = textsOf(sheet.items.filter((i) => i.kind === 'text' && regionHas(r, i)));
    const dims = all.filter((d) => regionHas(r, d.text));
    return dimReport(dims, { region: r.id, texts, sheetTexts, ...(frame ? { frame } : {}) });
  });
}
