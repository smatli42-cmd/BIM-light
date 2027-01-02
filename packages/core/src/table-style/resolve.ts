// Který vzhled výkaz má: styl projektu nebo programu a odchylka výkazu. Výkaz bez stylu má Výchozí.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { sheetLook, type SheetLook } from '../sheet/look.ts';
import { applyPatch, diffPatch } from './patch.ts';
import { builtInStyles, DEFAULT_TABLE_STYLE, PRESET_IDS } from './presets.ts';
import {
  AUTO_COLUMN,
  columnKey,
  type ScheduleLook,
  type TableColumnLook,
  type TableLine,
  type TableStyle,
} from './types.ts';

/** Všechny styly: programu (změněné v projektu v jeho podobě), pak vlastní podle názvu. */
export function tableStyles(m: Model): TableStyle[] {
  const built = builtInStyles(sheetLook(m.display));
  const ids = new Set(built.map((s) => s.id));
  const own = Object.values(m.tableStyles).filter((s) => !ids.has(s.id));
  return [
    ...built.map((s) => (PRESET_IDS.has(s.id) ? (m.tableStyles[s.id] ?? s) : s)),
    ...own.sort((a, b) => a.name.localeCompare(b.name, 'cs', { numeric: true })),
  ];
}

export const isOwnStyle = (id: Id): boolean => id !== DEFAULT_TABLE_STYLE && !PRESET_IDS.has(id);

/** Předvolba programu v původní podobě; vlastní styl a Výchozí = undefined. */
export const factoryStyle = (m: Model, id: Id): TableStyle | undefined =>
  PRESET_IDS.has(id) ? builtInStyles(sheetLook(m.display)).find((s) => s.id === id) : undefined;

export const tableStyleOf = (m: Model, id: Id | undefined): TableStyle | undefined =>
  tableStyles(m).find((s) => s.id === id);

/** Styl výkazu bez jeho odchylky; neznámý styl (jiný projekt) = Výchozí. */
export function scheduleBaseStyle(m: Model, def: ScheduleDef): TableStyle {
  const all = tableStyles(m);
  const by = (id: Id) => all.find((s) => s.id === id);
  const found = (def.look && by(def.look.styleId)) ?? by(DEFAULT_TABLE_STYLE);
  if (!found) throw new Error('Chybí výchozí styl tabulky');
  return found;
}

/** Vzhled výkazu, jak se kreslí. */
export const scheduleStyle = (m: Model, def: ScheduleDef): TableStyle =>
  applyPatch(scheduleBaseStyle(m, def), def.look?.over);

/** Zápis vzhledu `style` do výkazu se stylem `base`: jen rozdíl; Výchozí beze změny = žádný záznam. */
export function lookFor(base: TableStyle, style: TableStyle): ScheduleLook | undefined {
  const over = diffPatch(base, style);
  if (!over && base.id === DEFAULT_TABLE_STYLE) return undefined;
  return { styleId: base.id, ...(over && { over }) };
}

/** Výkaz se vzhledem `look`; undefined = bez záznamu (Výchozí). */
export function withScheduleLook(def: ScheduleDef, look: ScheduleLook | undefined): ScheduleDef {
  const { look: _old, ...rest } = def;
  return look ? { ...rest, look } : rest;
}

/**
 * Výkaz projektu `m`, který stejně vypadá i bez jeho vlastních stylů: smazaný styl, nebo kopie do projektu `target`,
 * kde může být i styl programu upravený jinak.
 */
export function withoutOwnStyle(m: Model, def: ScheduleDef, target: Model = m): ScheduleDef {
  const id = def.look?.styleId;
  if (!id || (!isOwnStyle(id) && !m.tableStyles[id] && !target.tableStyles[id])) return def;
  const base = tableStyleOf(target, isOwnStyle(id) ? DEFAULT_TABLE_STYLE : id);
  return base ? withScheduleLook(def, lookFor(base, scheduleStyle(m, def))) : def;
}

/** Výkazy, které mají styl `id`. */
export const schedulesWithStyle = (m: Model, id: Id): ScheduleDef[] =>
  Object.values(m.schedules).filter((d) => scheduleBaseStyle(m, d).id === id);

export const columnLook = (s: TableStyle, source: string, field: string): TableColumnLook =>
  s.columns[columnKey(source, field)] ?? AUTO_COLUMN;

/**
 * Grafika listu podle stylu tabulky: karty, legendy a texty pod tabulkou tak mají stejné písmo a čáry. Čára, která se
 * nekreslí, má pero 0 (vynechá ji schedule-drawing.ts).
 */
export function styledLook(look: SheetLook, s: TableStyle): SheetLook {
  const { row } = s.parts;
  const k = row.size / look.g.valueHeight;
  const stroke = (l: TableLine) => ({ pen: l.pen ?? 0, color: l.color ?? look.color, lineType: l.lineType });
  return {
    ...look,
    block: stroke(s.lines.outer),
    grid: stroke(s.lines.row),
    color: row.color ?? look.color,
    ...(row.font && { font: row.font }),
    ...(row.italic && { italic: true }),
    g: {
      ...look.g,
      valueHeight: row.size,
      labelHeight: look.g.labelHeight * k,
      bigHeight: look.g.bigHeight * k,
    },
  };
}

/** Grafika listu pro výkaz `def`. */
export const scheduleLook = (m: Model, def: ScheduleDef): SheetLook =>
  styledLook(sheetLook(m.display), scheduleStyle(m, def));
