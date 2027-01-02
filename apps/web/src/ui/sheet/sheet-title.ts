// Titulek kresby v okně výkresu (připomínka uživatele 2026-12-12): tah titulku nezávisle na rámečku kresby
// s přichycením pod / nad kresbu, k levému okraji a ke středu (Alt = bez přichycení; logika snapTitle
// v jádře), náhled tahu a hledání titulku pod kurzorem (dvojklik = přepis celého řádku).
import {
  drawingTitle,
  sheetLook,
  snapTitle,
  titleLayout,
  titleLookOf,
  type ComposedSheet,
  type Model,
  type Primitive,
  type TitlePos,
  type Vec2,
} from '@bim-light/core';

type Rect = { x: number; y: number; w: number; h: number };

export interface TitleDrag {
  readonly id: string;
  readonly from: Vec2;
  /** Rámeček kresby a titulek na začátku tahu (levý konec čáry a výška čáry vůči rámečku). */
  readonly rect: Rect;
  readonly left: number;
  readonly y: number;
  readonly width: number;
  readonly align: 'left' | 'center';
  pos: TitlePos | null;
}

/** Přesah hledání titulku kolem jeho obálky (mm papíru). */
const PAD = 1;

/** Kresba, jejíž titulek leží pod bodem papíru (poslední nahoře). */
export function titleAt(c: ComposedSheet | null, p: Vec2): string | null {
  const hit = (r: Rect) =>
    p.x >= r.x - PAD && p.x <= r.x + r.w + PAD && p.y >= r.y - PAD && p.y <= r.y + r.h + PAD;
  const d = [...(c?.drawings ?? [])].reverse().find((x) => x.title && hit(x.title.rect));
  return d?.drawing.id ?? null;
}

/** Obálka titulku kresby na papíře. */
export function titleRect(c: ComposedSheet | null, id: string): Rect | null {
  return c?.drawings.find((x) => x.drawing.id === id)?.title?.rect ?? null;
}

export function startTitle(c: ComposedSheet | null, id: string, p: Vec2): TitleDrag | null {
  const d = c?.drawings.find((x) => x.drawing.id === id);
  const t = d?.title;
  if (!d || !t) return null;
  const [a] = t.line;
  return {
    id,
    from: p,
    rect: d.rect,
    left: a.x - d.rect.x,
    y: a.y - d.rect.y,
    width: t.rect.w,
    // Název tabulky zarovnaný vpravo se táhne za levý konec.
    align: t.align === 'center' ? 'center' : 'left',
    pos: null,
  };
}

/** Tah titulku: nová poloha s přichycením (`tol` mm papíru; `free` = Alt). */
export function moveTitle(m: Model, t: TitleDrag, p: Vec2, tol: number, free: boolean): void {
  const want = { left: t.left + p.x - t.from.x, y: t.y + p.y - t.from.y, width: t.width, align: t.align };
  t.pos = snapTitle(sheetLook(m.display), t.rect, want, tol, free);
}

/**
 * Náhled tahu: v hotové kompozici se vymění jen titulek tažené kresby (kresby pohledů zůstanou z mezipaměti –
 * žádné nové skládání výkresu z kopie modelu při pohybu myši).
 */
export function withTitlePreview(
  m: Model,
  c: ComposedSheet | null,
  t: TitleDrag | null,
): ComposedSheet | null {
  const pos = t?.pos;
  const placed = c?.drawings.find((d) => d.drawing.id === t?.id);
  if (!c || !t || !pos || !placed?.title) return c;
  const look = titleLookOf(m, sheetLook(m.display), placed.drawing);
  const moved = { ...placed, title: titleLayout(look, placed.rect, pos, placed.title.text, c.frame) };
  const own = (p: Primitive) => p.source.role === 'drawingTitle' && p.source.elementId === t.id;
  const primitives = [...c.paper.primitives.filter((p) => !own(p)), ...drawingTitle(moved, look)];
  return {
    ...c,
    paper: { ...c.paper, primitives },
    drawings: c.drawings.map((d) => (d === placed ? moved : d)),
  };
}
