// Odkaz na obrys listu (navrh-pdf-podklad 5, PM3): místo opisování bodů pošle AI v argumentech příkazu
// { "$sheet": { sheet, region, outline | at, frame?, layers?, hidden?, outer? } } a most ho před spuštěním nahradí obrysem
// { points, bulges, holes } ve skutečných mm. Rámec bez měřítka bere měřítko oblasti, bez origin levý dolní
// roh obrysu (obrys začne v [0; 0] – dílec zůstane na místě). Chybný odkaz = chyba, příkaz se nespustí.
import {
  frameError,
  outlineAt,
  outlineContour,
  outlineOut,
  RefQueryError,
  type RefFrame,
  type RefOutline,
} from '@bim-light/core';
import { outlineRange, outlinesOf } from './outlines-tool.ts';
import type { Sheets } from './sheets.ts';

export interface SheetRefResolved {
  /** Cesta v argumentech („contour“, „args.contour“). */
  readonly path: string;
  readonly sheet: string;
  readonly region: string | null;
  readonly outline: number;
  readonly frame: RefFrame;
  readonly points: number;
  readonly arcs: number;
  readonly holes: number;
  readonly size: { readonly w: number; readonly h: number };
}

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** Obsahují argumenty někde odkaz $sheet? */
export function hasSheetRef(x: unknown): boolean {
  if (Array.isArray(x)) return x.some(hasSheetRef);
  return isObj(x) && ('$sheet' in x || Object.values(x).some(hasSheetRef));
}

/** Bod odkazu: {x, y} i [x, y] (PM5-9); jiný tvar = chyba s příkladem. */
function refPoint(x: unknown, name: string): { x: number; y: number } | undefined {
  if (x === undefined) return undefined;
  const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  if (Array.isArray(x) && x.length === 2 && num(x[0]) && num(x[1])) return { x: x[0], y: x[1] };
  if (isObj(x) && num(x['x']) && num(x['y'])) return { x: x['x'], y: x['y'] };
  throw new RefQueryError(
    `$sheet.${name} musí být bod {x, y} nebo [x, y] v mm papíru, je ${JSON.stringify(x)}.`,
  );
}

/** Odkaz s body převedenými na {x, y} (at, frame.origin, frame.at). */
function normRef(ref: Record<string, unknown>): Record<string, unknown> {
  const f = isObj(ref['frame']) ? ref['frame'] : undefined;
  const frame = f && {
    ...f,
    ...(f['origin'] !== undefined ? { origin: refPoint(f['origin'], 'frame.origin') } : {}),
    ...(f['at'] !== undefined ? { at: refPoint(f['at'], 'frame.at') } : {}),
  };
  return {
    ...ref,
    ...(ref['at'] !== undefined ? { at: refPoint(ref['at'], 'at') } : {}),
    ...(frame ? { frame } : {}),
  };
}

function pickOutline(list: readonly RefOutline[], ref: Record<string, unknown>, where: string): RefOutline {
  if (ref['outline'] !== undefined) {
    const o = list.find((x) => x.id === ref['outline']);
    if (!o)
      throw new RefQueryError(
        `Obrys ${String(ref['outline'])} neexistuje, ${where} má ${outlineRange(list)}.`,
      );
    return o;
  }
  const at = ref['at'] as { x?: unknown; y?: unknown } | undefined;
  if (typeof at?.x !== 'number' || typeof at.y !== 'number')
    throw new RefQueryError(
      '$sheet potřebuje outline (číslo z pdf_outlines) nebo at {x, y} / [x, y] v mm papíru.',
    );
  const o = outlineAt(list, { x: at.x, y: at.y });
  if (!o) throw new RefQueryError(`V bodě [${at.x}; ${at.y}] žádný obrys není (${where}, pdf_outlines).`);
  return o;
}

function frameOf(ref: Record<string, unknown>, scale: number | null, o: RefOutline): RefFrame {
  const f = (isObj(ref['frame']) ? ref['frame'] : {}) as Partial<RefFrame>;
  const s = f.scale ?? scale;
  if (s == null) throw new RefQueryError('Oblast nemá ověřené měřítko – zadej frame.scale (25 = 1:25).');
  const frame: RefFrame = { ...f, scale: s, origin: f.origin ?? { x: o.box.x0, y: o.box.y0 } };
  const e = frameError(frame);
  if (e) throw new RefQueryError(e);
  return frame;
}

/** Jeden odkaz → obrys pro příkaz a záznam „resolved“. */
function resolveOne(sheets: Sheets, raw: unknown, path: string) {
  if (!isObj(raw)) throw new RefQueryError('$sheet musí být objekt {sheet, region, outline | at, frame}.');
  const ref = normRef(raw);
  const s = sheets.get(String(ref['sheet'] ?? ''));
  if (!s)
    throw new RefQueryError(`List ${String(ref['sheet'])} není otevřený – nejdřív pdf_open s cestou k PDF.`);
  const region = ref['region'] === undefined ? undefined : s.regions.find((r) => r.id === ref['region']);
  if (ref['region'] !== undefined && !region)
    throw new RefQueryError(
      `Oblast ${String(ref['region'])} neexistuje, list má ${s.regions.map((r) => r.id).join(', ')}.`,
    );
  const layers = Array.isArray(ref['layers']) ? (ref['layers'] as string[]) : undefined;
  const where = region ? `oblast ${region.id}` : 'list';
  const o = pickOutline(
    outlinesOf(s, region, layers, ref['hidden'] === true, ref['outer'] === true),
    ref,
    where,
  );
  const scale = region ? (s.dims.find((d) => d.region === region.id)?.scale ?? null) : null;
  const frame = frameOf(ref, scale, o);
  const contour = outlineContour(o, frame);
  const box = outlineOut(o, frame).box;
  const resolved: SheetRefResolved = {
    path,
    sheet: s.id,
    region: region?.id ?? null,
    outline: o.id,
    frame,
    points: contour.points.length,
    arcs: contour.bulges.filter((k) => k !== 0).length,
    holes: contour.holes?.length ?? 0,
    size: { w: Math.round(box.x1 - box.x0), h: Math.round(box.y1 - box.y0) },
  };
  return { contour, resolved };
}

/** Argumenty s nahrazenými odkazy $sheet; chyba odkazu = RefQueryError (nic se nespustí). */
export function resolveSheetRefs(sheets: Sheets, args: Record<string, unknown>) {
  const resolved: SheetRefResolved[] = [];
  const walk = (x: unknown, path: string): unknown => {
    if (Array.isArray(x)) return x.map((v, i) => walk(v, `${path}[${i}]`));
    if (!isObj(x)) return x;
    if ('$sheet' in x) {
      const r = resolveOne(sheets, x['$sheet'], path);
      resolved.push(r.resolved);
      return r.contour;
    }
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v, path ? `${path}.${k}` : k)]));
  };
  return { args: walk(args, '') as Record<string, unknown>, resolved };
}
