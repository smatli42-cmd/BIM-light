// Složky výkresů a číslování (návrh výkresových listů 3.4): číslo = předpona + oddělovač + pořadí se dvěma
// číslicemi (D.1.1.01); ručně přepsané číslo se nepřepočítává, vyřazený list (titulní) číslo nemá.
// Předvolby složek jsou data; Atypy a Interiér jsou z návrhu výkresu interiéru 4.7 (výkresy atypů nábytku
// a zařizovacích předmětů).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Sheet, SheetFolder } from './types.ts';

export interface FolderPreset {
  readonly key: string;
  readonly name: string;
  readonly prefix: string;
}

export const SHEET_FOLDER_PRESETS: readonly FolderPreset[] = [
  { key: 'situace', name: 'Situační výkresy', prefix: 'C' },
  { key: 'architektura', name: 'Architektonicko-stavební řešení', prefix: 'D.1.1' },
  { key: 'konstrukce', name: 'Stavebně konstrukční řešení', prefix: 'D.1.2' },
  { key: 'pbr', name: 'Požárně bezpečnostní řešení', prefix: 'D.1.3' },
  { key: 'atypy', name: 'Atypy', prefix: 'AT' },
  { key: 'interier', name: 'Interiér', prefix: 'I' },
];

export const folderPreset = (key: string) => SHEET_FOLDER_PRESETS.find((p) => p.key === key);

export const sheetsOf = (m: Model): Readonly<Record<Id, Sheet>> => m.sheets;
export const foldersOf = (m: Model): Readonly<Record<Id, SheetFolder>> => m.sheetFolders;

const byOrder = <T extends { order: number; id: Id }>(a: T, b: T) =>
  a.order - b.order || (a.id < b.id ? -1 : 1);

/** Složky v pořadí. */
export const orderedFolders = (m: Model): SheetFolder[] => Object.values(foldersOf(m)).sort(byOrder);

/** Výkresy složky v pořadí (null = bez složky; neexistující složka = bez složky). */
export function sheetsInFolder(m: Model, folderId: Id | null): Sheet[] {
  const folders = foldersOf(m);
  const home = (s: Sheet) => (s.folderId && folders[s.folderId] ? s.folderId : null);
  return Object.values(sheetsOf(m))
    .filter((s) => home(s) === folderId)
    .sort(byOrder);
}

/** Porovnání čísel výkresů nerozlišuje velikost písmen. */
const numberKey = (n: string) => n.trim().toLocaleUpperCase('cs');

/** Automatické číslo výkresu podle pořadí ve složce (bez ručního přepisu); ručně zadaná čísla ostatních přeskočí. */
export function autoNumber(m: Model, sheet: Sheet): string {
  if (sheet.unnumbered) return '';
  const folder = sheet.folderId ? foldersOf(m)[sheet.folderId] : undefined;
  const list = sheetsInFolder(m, folder ? folder.id : null).filter((s) => !s.unnumbered);
  const label = (index: number) => {
    const n = String(index).padStart(folder?.digits ?? 2, '0');
    return folder?.prefix ? `${folder.prefix}${folder.separator}${n}` : n;
  };
  const taken = new Set(
    Object.values(sheetsOf(m)).flatMap((s) =>
      s.id !== sheet.id && s.number !== undefined ? [numberKey(s.number)] : [],
    ),
  );
  let last = 0;
  for (const [i, s] of list.entries()) {
    if (s.id !== sheet.id && s.number !== undefined) continue;
    last = Math.max(last, i) + 1;
    while (taken.has(numberKey(label(last)))) last++;
    if (s.id === sheet.id) break;
  }
  return label(Math.max(last, 1));
}

/** Číslo výkresu: ručně přepsané, jinak automatické. */
export const sheetNumber = (m: Model, sheet: Sheet): string => sheet.number ?? autoNumber(m, sheet);

/** „Výkres X z Y“ v rámci složky (číslované výkresy). */
export function sheetOfCount(m: Model, sheet: Sheet): { index: number; count: number } {
  const folders = foldersOf(m);
  const folderId = sheet.folderId && folders[sheet.folderId] ? sheet.folderId : null;
  const list = sheetsInFolder(m, folderId).filter((s) => !s.unnumbered);
  return { index: list.findIndex((s) => s.id === sheet.id) + 1, count: list.length };
}

/** Další pořadí na konec složky. */
export function nextOrder(items: readonly { order: number }[]): number {
  return items.reduce((max, i) => Math.max(max, i.order), -1) + 1;
}
