// Nastavení úchopů objektů F3 (AutoCAD OSNAP; standard ručního kreslení 2.19): které body prvků se nabízejí.
// Jedna sada pro celý program (půdorys, řez, výkres, razítko, Editor 2D) – filtr kandidátů služby přichytávání,
// žádná plocha nemá vlastní. Jednorázová zkratka (END, MID…) platí jen pro jeden bod. Ukládá se v nastavení
// uživatele, ne v projektu (data modelu se nemění).
import type { SnapCandidate } from './types.ts';

export type OsnapMode =
  | 'endpoint'
  | 'midpoint'
  | 'center'
  | 'quadrant'
  | 'intersection'
  | 'extension'
  | 'perpendicular'
  | 'tangent'
  | 'nearest'
  | 'insertion'
  | 'node';

export interface OsnapDef {
  readonly mode: OsnapMode;
  /** Název v nabídce F3 (česky, jako v AutoCADu CZ). */
  readonly label: string;
  /** Jednorázová zkratka do příkazového řádku (AutoCAD). */
  readonly alias: readonly string[];
}

/** Pořadí = pořadí v nabídce (AutoCAD Nastavení kreslení › Uchopení objektu). */
export const OSNAP_MODES: readonly OsnapDef[] = [
  { mode: 'endpoint', label: 'Koncový bod', alias: ['END', 'ENDP'] },
  { mode: 'midpoint', label: 'Střed', alias: ['MID'] },
  { mode: 'center', label: 'Střed kružnice / oblouku', alias: ['CEN'] },
  { mode: 'quadrant', label: 'Kvadrant', alias: ['QUA', 'QUAD'] },
  { mode: 'intersection', label: 'Průsečík', alias: ['INT'] },
  { mode: 'extension', label: 'Prodloužení', alias: ['EXT'] },
  { mode: 'perpendicular', label: 'Kolmo', alias: ['PER'] },
  { mode: 'tangent', label: 'Tečna', alias: ['TAN'] },
  { mode: 'nearest', label: 'Nejbližší (na čáře, líc)', alias: ['NEA'] },
  { mode: 'insertion', label: 'Bod vložení', alias: ['INS'] },
  { mode: 'node', label: 'Uzel (úchyt prvku)', alias: ['NOD', 'NODE'] },
];

export const ALL_OSNAP: readonly OsnapMode[] = OSNAP_MODES.map((d) => d.mode);

/**
 * Výchozí sada = dosavadní chování programu (všechny body kromě prodloužení, které je nové). Na rozdíl od
 * AutoCADu je zapnutý i Nejbližší: kreslení stěn na líc ho potřebuje (Rozhodl Code ED 45).
 */
export const DEFAULT_OSNAP: readonly OsnapMode[] = ALL_OSNAP.filter((m) => m !== 'extension');

export const isOsnapMode = (v: unknown): v is OsnapMode => ALL_OSNAP.includes(v as OsnapMode);

/** Do jakého druhu úchopu kandidát patří (líc a osa = nejbližší; úchyt a vložný bod mají vlastní). */
export function osnapModeOf(c: Pick<SnapCandidate, 'kind' | 'mode'>): OsnapMode {
  if (c.mode) return c.mode;
  if (c.kind === 'face' || c.kind === 'axis') return 'nearest';
  return c.kind;
}

/** Jednorázová zkratka „END“, „mid“… → druh úchopu; null = není zkratka úchopu. */
export function osnapAlias(text: string): OsnapMode | null {
  const t = text.trim().toUpperCase();
  return OSNAP_MODES.find((d) => d.alias.includes(t))?.mode ?? null;
}

/** Seřadí a odstraní duplicity a neznámé druhy (uložená hodnota, parametr AI). */
export function normalizeOsnap(list: readonly unknown[]): OsnapMode[] {
  return ALL_OSNAP.filter((m) => list.includes(m));
}

export interface OsnapChange {
  /** Celá nová sada. */
  readonly modes?: readonly string[];
  readonly add?: readonly string[];
  readonly remove?: readonly string[];
  /** all = vybrat vše, none = zrušit vše, default = výchozí sada. */
  readonly preset?: 'all' | 'none' | 'default';
}

/** Změna sady (nabídka F3 i nástroj AI app.osnap stejnou cestou); neznámý druh = chyba s výčtem. */
export function changeOsnap(
  cur: readonly OsnapMode[],
  c: OsnapChange,
): { ok: true; modes: OsnapMode[] } | { ok: false; message: string } {
  const bad = [...(c.modes ?? []), ...(c.add ?? []), ...(c.remove ?? [])].filter((m) => !isOsnapMode(m));
  if (bad.length)
    return { ok: false, message: `Neznámý druh úchopu ${bad.join(', ')}; platí ${ALL_OSNAP.join(', ')}` };
  const preset = { all: ALL_OSNAP, none: [], default: DEFAULT_OSNAP }[c.preset ?? 'default'];
  let next: readonly string[] = c.modes ?? (c.preset ? preset : cur);
  next = [...next, ...(c.add ?? [])].filter((m) => !(c.remove ?? []).includes(m));
  return { ok: true, modes: normalizeOsnap(next) };
}
