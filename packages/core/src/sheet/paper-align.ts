// Vodítka zarovnání na papíře (V3b, připomínka uživatele 2026-12-13): při vkládání a posouvání textu v razítku
// (a na výkrese) se bod srovná s vložným bodem jiného textu, s koncem nebo rohem čáry či obdélníku a s okrajem
// – svisle (stejné x) a vodorovně (stejné y) zvlášť; bod se na vodítko přichytí (Archicad / Revit vodítka).
// Řídí se vložný bod textu (podle zarovnání vlevo / na střed / vpravo). Náhled razítka na listu: obrys papíru
// a rámečku v souřadnicích razítka (razítko vpravo dole v rámečku, jen zobrazení editoru).
import { shapeVertices } from '../drafting/transform.ts';
import type { DraftItem } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { frameRect, paperSize, type Rect } from './formats.ts';
import type { SheetFormat } from './types.ts';

export interface AlignResult {
  readonly point: Vec2;
  /** Vodítka (úsečky v mm papíru) od bodu, se kterým se srovnal, k bodu kurzoru. */
  readonly guides: readonly (readonly [Vec2, Vec2])[];
}

/** Body pro zarovnání: vložné body textů a úchyty ostatní kresby (bez vynechaných položek) a body obrysu. */
export function alignTargets(items: readonly DraftItem[], outline: readonly Vec2[], skip?: string): Vec2[] {
  return [...items.filter((d) => d.id !== skip).flatMap((d) => shapeVertices(d.shape)), ...outline];
}

/** Bod srovnaný s nejbližším bodem v x a v y (každá osa zvlášť do `tol` mm) a vodítka k těm bodům. */
export function alignPoint(p: Vec2, targets: readonly Vec2[], tol: number): AlignResult {
  let bx: Vec2 | null = null;
  let by: Vec2 | null = null;
  for (const t of targets) {
    if (Math.abs(t.x - p.x) <= tol && (!bx || Math.abs(t.x - p.x) < Math.abs(bx.x - p.x))) bx = t;
    if (Math.abs(t.y - p.y) <= tol && (!by || Math.abs(t.y - p.y) < Math.abs(by.y - p.y))) by = t;
  }
  const point = { x: bx?.x ?? p.x, y: by?.y ?? p.y };
  const guides: (readonly [Vec2, Vec2])[] = [];
  if (bx) guides.push([bx, point]);
  if (by) guides.push([by, point]);
  return { point, guides };
}

/** Náhled razítka na listu: papír a rámeček v souřadnicích razítka (razítko vpravo dole v rámečku). */
export function blockOnSheet(
  format: SheetFormat,
  block: { w: number; h: number },
): { paper: Rect; frame: Rect } {
  const s = paperSize(format);
  const f = frameRect(format);
  const o = { x: f.x + f.w - block.w, y: f.y };
  return {
    paper: { x: -o.x, y: -o.y, w: s.width, h: s.height },
    frame: { x: f.x - o.x, y: f.y - o.y, w: f.w, h: f.h },
  };
}
