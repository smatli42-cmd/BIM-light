// Fakta listu mezi oblastmi (navrh-pdf-podklad 4.5, PM3 – pdf_facts): legenda jako řádky buněk a vazby
// oblastí – pohled nebo řez ↔ půdorys podle shodné šířky kresby (skutečné mm) a řez ↔ značka řezu v půdorysu.
// Jen nález se zdůvodněním; spojit je rozhoduje AI.
import type { Vec2 } from '../geometry/vec.ts';
import { boxOf, itemBox } from './bbox.ts';
import { outlineItems } from './outlines.ts';
import { markCode } from './region-words.ts';
import { regionHas, type RefRegion } from './regions.ts';
import type { RefItem, RefRect, RefSheet } from './types.ts';

type TextItem = Extract<RefItem, { kind: 'text' }>;

/** Řádky legendy shora dolů, buňky zleva doprava; titulek oblasti se vynechá. */
export function legendRows(sheet: RefSheet, region: RefRegion): string[][] {
  const texts = sheet.items
    .filter((it): it is TextItem => it.kind === 'text' && regionHas(region, it))
    .filter((t) => t.str.trim() !== region.title?.trim())
    .sort((a, b) => b.at.y - a.at.y);
  const rows: TextItem[][] = [];
  for (const t of texts) {
    const row = rows.at(-1);
    const first = row?.[0];
    if (row && first && Math.abs(first.at.y - t.at.y) <= 0.5 * Math.min(first.height, t.height)) row.push(t);
    else rows.push([t]);
  }
  return rows.map((r) => r.sort((a, b) => a.at.x - b.at.x).map((t) => t.str.trim()));
}

export interface RefLink {
  readonly from: string;
  readonly to: string;
  readonly by: 'width' | 'mark';
  /** Osa půdorysu, ve které šířka souhlasí (x = vodorovně, y = svisle). */
  readonly axis?: 'x' | 'y';
  /** Shodná šířka (skutečné mm). */
  readonly width?: number;
  /** Jen u osy x: pohled stojí pod / nad půdorysem se stejným začátkem kresby. */
  readonly aligned?: boolean;
  readonly mark?: string;
  readonly why: string;
}

/** Obal kresby oblasti (bez textů, kót, popisů). */
function drawBox(sheet: RefSheet, region: RefRegion): RefRect | null {
  const its = outlineItems(sheet, region);
  if (!its.length) return null;
  return boxOf(
    its.flatMap((it) => {
      const b = itemBox(it);
      return [
        { x: b.x0, y: b.y0 },
        { x: b.x1, y: b.y1 },
      ] as Vec2[];
    }),
  );
}

const VIEWS = new Set(['elevation', 'section']);
const same = (a: number, b: number) => Math.abs(a - b) <= Math.max(5, 0.01 * Math.max(a, b));

/** Vazba pohledu (řezu) na půdorys podle šířky kresby v ose x nebo y půdorysu. */
function widthLink(
  plan: RefRegion,
  pb: RefRect,
  ps: number,
  v: RefRegion,
  vb: RefRect,
  vs: number,
): RefLink | null {
  const w = (vb.x1 - vb.x0) * vs;
  for (const axis of ['x', 'y'] as const) {
    const pw = axis === 'x' ? (pb.x1 - pb.x0) * ps : (pb.y1 - pb.y0) * ps;
    if (!same(pw, w)) continue;
    const tol = 0.01 * (vb.x1 - vb.x0) + 0.5;
    // Souosost má smysl jen v ose x (pohled pod / nad půdorysem); u osy y se neuvádí.
    const aligned = axis === 'x' ? Math.abs(pb.x0 - vb.x0) <= tol : undefined;
    const width = Math.round(w);
    return {
      from: v.id,
      to: plan.id,
      by: 'width',
      axis,
      width,
      ...(aligned !== undefined && { aligned }),
      why: `šířka kresby ${width} mm souhlasí v ose ${axis}`,
    };
  }
  return null;
}

/** Kód řezu z titulku („ŘEZ A-A 1:25“ → „A“). */
export const titleCode = (title: string | null) =>
  title ? markCode(title.replace(/\s*\d+\s*:\s*\d+\s*$/, '')) : null;

/** Značka v oblasti: ze shluku značek (marks), nebo samotný text značky u kresby („A“ u čáry řezu). */
const hasMark = (sheet: RefSheet, r: RefRegion, code: string) =>
  r.marks.includes(code) ||
  sheet.items.some((it) => it.kind === 'text' && it.str.trim() === code && regionHas(r, it));

/** Vazby oblastí listu; scaleOf = měřítko oblasti (null = neznámé, šířka se nesrovnává). */
export function regionLinks(
  sheet: RefSheet,
  regions: readonly RefRegion[],
  scaleOf: (id: string) => number | null,
) {
  const links: RefLink[] = [];
  const box = new Map(regions.map((r) => [r.id, drawBox(sheet, r)]));
  const plans = regions.filter((r) => r.kind === 'plan');
  for (const v of regions.filter((r) => VIEWS.has(r.kind))) {
    const vs = scaleOf(v.id);
    const vb = box.get(v.id);
    for (const p of plans) {
      const ps = scaleOf(p.id);
      const pb = box.get(p.id);
      const l = vs && ps && vb && pb ? widthLink(p, pb, ps, v, vb, vs) : null;
      if (l) links.push(l);
    }
    const code = v.kind === 'section' ? titleCode(v.title) : null;
    for (const r of code ? regions.filter((x) => x !== v && hasMark(sheet, x, code)) : [])
      links.push({
        from: v.id,
        to: r.id,
        by: 'mark',
        mark: code as string,
        why: `značka řezu ${code} v ${r.id}`,
      });
  }
  return links;
}
