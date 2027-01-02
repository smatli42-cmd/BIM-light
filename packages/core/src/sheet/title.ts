// Titulek kresby na výkrese (návrh výkresových listů 3.5; připomínka uživatele 2026-12-12): text s poli jako
// razítko – výchozí „{Číslo kresby}  {Název pohledu}  {Měřítko}“. Uživatel přepisuje celý řádek (číslo
// i měřítko smí smazat, přesunout, připsat text); pole se dál počítají (změna měřítka se propíše). Titulek
// leží na čáře, jde přesunout tahem nezávisle na rámečku (pod / nad kresbu, k levému okraji, na střed).
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { scheduleTable } from '../schedule/table.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { tableTextWidth } from '../table-style/measure.ts';
import { scheduleStyle } from '../table-style/resolve.ts';
import type { TableAlign, TablePartLook, TableStyle } from '../table-style/types.ts';
import { frameRect, sheetFrame, type Rect } from './formats.ts';
import { drawingRect, TITLE_GAP } from './layout.ts';
import { sheetLook, type SheetLook } from './look.ts';
import { scaleLabel, sourceInfo } from './source.ts';
import { anchorAboveLine, fitHeight, TEXT_DESCENT, TEXT_PAD } from './text-place.ts';
import type { Sheet, SheetDrawing, TitlePos } from './types.ts';

/** Pole titulku: název v závorkách → hodnota (pořadí kresby, název pohledu velkými písmeny, měřítko). */
export const TITLE_FIELD_NAMES = ['Číslo kresby', 'Název pohledu', 'Měřítko'] as const;

/** Vzor titulku kresby: přepis kresby, vzor výkresu, výchozí vzor grafiky listu. */
export function titleTemplate(m: Model, sheet: Sheet, d: SheetDrawing): string {
  if (d.title === undefined && d.source.kind === 'schedule') return SCHEDULE_TITLE;
  return d.title ?? sheet.titleTemplate ?? sheetLook(m.display).g.titleTemplate;
}

/** Výkaz / legenda: titulek = název výkazu (jak ho uživatel napsal), nad tabulkou, bez čísla a měřítka. */
const SCHEDULE_TITLE = '{Název pohledu}';
const SCHEDULE_TITLE_GAP = 1;

/** Výchozí poloha titulku kresby `r`: výkaz nad tabulkou, ostatní pod kresbou. */
export function drawingTitlePos(look: SheetLook, d: SheetDrawing, r: Rect): PlacedTitlePos {
  if (d.titlePos) return d.titlePos;
  if (d.source.kind === 'schedule') return scheduleTitlePos(look, r);
  return defaultTitlePos(look);
}

/** Název nad tabulkou; se stylem tabulky zarovnaný k její šířce. */
function scheduleTitlePos(look: SheetLook, r: Rect): PlacedTitlePos {
  const align = look.title?.align ?? 'left';
  const x = align === 'left' ? 0 : align === 'right' ? r.w : r.w / 2;
  return { x, y: r.h + SCHEDULE_TITLE_GAP, align };
}

/** Poloha titulku na papíře: název tabulky smí být i vpravo. */
export type PlacedTitlePos = Omit<TitlePos, 'align'> & { readonly align: TableAlign };

/** Grafika titulku kresby: výkaz, jehož styl píše název sám, má písmo ze stylu. */
export function titleLookOf(m: Model, look: SheetLook, d: SheetDrawing): SheetLook {
  const def = d.source.kind === 'schedule' ? m.schedules[d.source.id] : undefined;
  return def?.look ? styledTitleLook(look, scheduleStyle(m, def)) : look;
}

export const styledTitleLook = (look: SheetLook, s: TableStyle): SheetLook =>
  s.title === 'own'
    ? { ...look, title: s.parts.title, g: { ...look.g, titleHeight: s.parts.title.size } }
    : look;

/** Název výkazu nad tabulkou v obdélníku `r` (náhled v okně Vzhled výkazu); styl bez názvu = null. */
export function scheduleTitle(m: Model, def: ScheduleDef, r: Rect): TitleLayout | null {
  const s = scheduleStyle(m, def);
  const look = styledTitleLook(sheetLook(m.display), s);
  return s.title === 'none'
    ? null
    : titleLayout(look, r, scheduleTitlePos(look, r), scheduleName(m, def.id, def.name));
}

/** Titulek, který k dalším listům výkazu doplnil program (commands/sheet/schedule.ts). */
const AUTO_TITLE = /^\{Název pohledu\} – pokračování( \d+)?$/;

/** Kresba bez titulku: vypnutý, nebo výkaz se stylem bez názvu, kterému uživatel titulek nenapsal. */
export function titleHidden(m: Model, d: SheetDrawing): boolean {
  if (d.showTitle !== undefined) return !d.showTitle;
  const def = d.source.kind === 'schedule' ? m.schedules[d.source.id] : undefined;
  if (!def?.look || (d.title !== undefined && !AUTO_TITLE.test(d.title))) return false;
  return scheduleStyle(m, def).title === 'none';
}

const hasNumber = (template: string) =>
  [...template.matchAll(/\{([^{}]+)\}/g)].some((f) => f[1]?.trim() === 'Číslo kresby');

/**
 * Čísla kreseb výkresu (0 = kresba se nečísluje). Číslo berou jen kresby, které ho v titulku ukazují: výkaz bez
 * čísla, skrytý titulek nebo titulek s vlastním textem řadu nepřeruší.
 */
export function drawingNumbers(m: Model, sheet: Sheet): number[] {
  let last = 0;
  return sheet.drawings.map((d) =>
    d.showTitle !== false && hasNumber(titleTemplate(m, sheet, d)) ? ++last : 0,
  );
}

/** Název výkazu; „včetně bouraných“ patří do stejného řádku, aby se tabulka pod ním neposunula. */
function scheduleName(m: Model, id: Id, name = ''): string {
  const note = scheduleTable(m, id)?.nameNote;
  return note ? `${name} – ${note}` : name;
}

/** Text titulku: pole nahradí hodnotami, neznámé pole zůstane, jak je; přebytečné mezery pryč. */
export function titleText(m: Model, d: SheetDrawing, index: number, template: string): string {
  const info = sourceInfo(m, d.source);
  const values: Record<string, string> = {
    'Číslo kresby': String(index),
    'Název pohledu':
      d.source.kind === 'schedule'
        ? scheduleName(m, d.source.id, info?.name)
        : (info?.name ?? '').toUpperCase(),
    Měřítko: info ? scaleLabel(info) : '',
  };
  return template.replace(/\{([^{}]+)\}/g, (all, k: string) => values[k.trim()] ?? all).trim();
}

/** Výchozí poloha: čára titulku pod kresbou u levého okraje (text nad čárou s odsazením). */
export function defaultTitlePos(look: SheetLook): TitlePos {
  const h = look.g.titleHeight;
  return { x: 0, y: -(TITLE_GAP + h + TEXT_PAD + TEXT_DESCENT * h), align: 'left' };
}

/** Výška titulku nad jeho čárou (text i s odsazením). */
const titleRise = (h: number) => TEXT_PAD + TEXT_DESCENT * h + h;

export interface TitleLayout {
  readonly text: string;
  /** Bod textu (kotva) a zarovnání. */
  readonly at: Vec2;
  readonly align: TableAlign;
  /** Písmo názvu ze stylu tabulky; chybí = titulek výkresu s čárou. */
  readonly part?: TablePartLook;
  /** Podklad názvu přes šířku tabulky (jen se stylem). */
  readonly back?: Rect;
  /** Výška textu (mm papíru); dlouhý titulek je menší, aby se vešel na papír. */
  readonly h: number;
  /** Čára titulku na papíře. */
  readonly line: readonly [Vec2, Vec2];
  /** Obálka titulku na papíře (hledání pod kurzorem, tah). */
  readonly rect: Rect;
}

/** Rámeček listu, do kterého se titulky vejdou. */
export const titleRoom = (s: Sheet): Rect => frameRect(s.format, sheetFrame(s));

/** Kolik místa (mm) má titulek od své kotvy do okraje `room`; kotva u kraje nebo mimo papír = bez omezení. */
function roomAt(px: number, align: TableAlign, room: Rect | undefined): number {
  if (!room) return Infinity;
  const right = room.x + room.w - px;
  if (align === 'right') return px - room.x < MIN_TITLE ? Infinity : px - room.x;
  const w = align === 'center' ? 2 * Math.min(right, px - room.x) : right;
  return w < MIN_TITLE ? Infinity : w;
}
const MIN_TITLE = 20;

/** Výška názvu tabulky; název delší než místo na papíře se zmenší. */
function fitPart(p: TablePartLook, text: string, width: number): number {
  const w = tableTextWidth(p, text);
  return w > width ? (p.size * width) / w : p.size;
}

/**
 * Rozložení titulku kresby na papíře z obdélníku kresby `r`. Titulek delší než místo do okraje `room` se zmenší
 * (jako hodnoty razítka), aby se na papíře neuřízl.
 */
export function titleLayout(
  look: SheetLook,
  r: Rect,
  pos: PlacedTitlePos,
  text: string,
  room?: Rect,
): TitleLayout {
  const part = look.title;
  const free = roomAt(r.x + pos.x, pos.align, room);
  const h = part ? fitPart(part, text, free) : fitHeight(text, look.g.titleHeight, free);
  const size = part ? tableTextWidth({ ...part, size: h }, text) : textWidth(text, h) * 1.25;
  const w = Math.max(MIN_TITLE, size);
  const lineY = r.y + pos.y;
  const px = r.x + pos.x;
  const x0 = pos.align === 'center' ? px - w / 2 : pos.align === 'right' ? px - w : px;
  return {
    text,
    at: { x: px, y: anchorAboveLine(lineY, h) },
    align: pos.align,
    h,
    ...(part && {
      part,
      back: { x: r.x, y: lineY - SCHEDULE_TITLE_GAP, w: r.w, h: titleRise(h) + 2 * SCHEDULE_TITLE_GAP },
    }),
    line: [
      { x: x0, y: lineY },
      { x: x0 + w, y: lineY },
    ],
    rect: { x: x0, y: lineY, w, h: titleRise(h) },
  };
}

/** Titulek kresby `d` (pořadí `index`) na papíře; vypnutý = null. */
export function placedTitle(m: Model, sheet: Sheet, look: SheetLook, d: SheetDrawing, index: number) {
  if (titleHidden(m, d)) return null;
  const own = titleLookOf(m, look, d);
  const rect = drawingRect(m, d);
  const text = titleText(m, d, index, titleTemplate(m, sheet, d));
  return titleLayout(own, rect, drawingTitlePos(own, d, rect), text, titleRoom(sheet));
}

/** Šířka titulku kresby, která na výkres teprve přijde (0 = bez titulku); místo na papíře ji neomezuje. */
export function ownTitleWidth(m: Model, sheet: Sheet, d: SheetDrawing): number {
  if (titleHidden(m, d)) return 0;
  const look = titleLookOf(m, sheetLook(m.display), d);
  const text = titleText(m, d, sheet.drawings.length + 1, titleTemplate(m, sheet, d));
  return titleLayout(look, drawingRect(m, d), defaultTitlePos(look), text).rect.w;
}

/** Místo, které na papíře zabírají titulky kreseb. */
export function titleRects(m: Model, sheet: Sheet): Rect[] {
  const look = sheetLook(m.display);
  const numbers = drawingNumbers(m, sheet);
  return sheet.drawings.flatMap((d, i) => placedTitle(m, sheet, look, d, numbers[i] ?? 0)?.rect ?? []);
}

/** Poloha titulku nad kresbou (čára nad horním okrajem o mezeru). */
export const aboveY = (r: Rect) => r.h + TITLE_GAP;

/** Tažený titulek: levý konec čáry a výška čáry vůči rámečku kresby, šířka a původní zarovnání. */
export interface TitleDrag {
  readonly left: number;
  readonly y: number;
  readonly width: number;
  readonly align: 'left' | 'center';
}

/**
 * Přichycení taženého titulku (poloha vůči rámečku kresby `r`): svisle pod kresbu (výchozí) nebo nad ni,
 * vodorovně levým koncem k levému okraji, nebo středem ke středu kresby (pak zarovnání na střed).
 * `tol` v mm papíru; `free` = Alt (bez přichycení, zarovnání zůstane).
 */
export function snapTitle(look: SheetLook, r: Rect, t: TitleDrag, tol: number, free: boolean): TitlePos {
  const center = t.left + t.width / 2;
  const keep: TitlePos =
    t.align === 'center' ? { x: center, y: t.y, align: 'center' } : { x: t.left, y: t.y, align: 'left' };
  if (free) return keep;
  const y = [defaultTitlePos(look).y, aboveY(r)].find((c) => Math.abs(c - t.y) <= tol) ?? t.y;
  if (Math.abs(t.left) <= tol) return { x: 0, y, align: 'left' };
  if (Math.abs(center - r.w / 2) <= tol) return { x: r.w / 2, y, align: 'center' };
  return { ...keep, y };
}
