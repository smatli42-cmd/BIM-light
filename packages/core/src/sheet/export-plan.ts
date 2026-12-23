// Co a jak se exportuje do PDF: výběr výkresů v pořadí Organizátoru, rozdělení do souborů a jejich názvy. Stejný plán
// používá okno exportu, příkaz i AI; samotné PDF sestaví @bim-light/core/pdf.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sheetName } from './fields.ts';
import { orderedFolders, sheetNumber, sheetsInFolder } from './folders.ts';
import type { Sheet, SheetFolder } from './types.ts';

export type PdfColors = 'color' | 'mono';
/** Všechny výkresy v jednom souboru, nebo každý ve svém. */
export type PdfFiles = 'one' | 'each';

export interface PdfExportRequest {
  /** Jen tyto výkresy; chybí i se složkou = všechny. */
  readonly sheetIds?: readonly Id[];
  /** Výkresy složky; null = výkresy bez složky. */
  readonly folderId?: Id | null;
  readonly files?: PdfFiles;
  readonly colors?: PdfColors;
  readonly layers?: boolean;
}

export interface PdfPlanFile {
  /** Název souboru i s příponou. */
  readonly name: string;
  readonly sheetIds: readonly Id[];
}

export interface PdfExportPlan {
  /** Název projektu do údajů o souboru. */
  readonly title: string;
  readonly files: readonly PdfPlanFile[];
  readonly colors: PdfColors;
  readonly layers: boolean;
}

export const PDF_DEFAULTS = { files: 'one', colors: 'color', layers: true } as const;

/** Výkresy projektu v pořadí Organizátoru: složky, pak výkresy bez složky. */
export const orderedSheets = (m: Model): Sheet[] => [
  ...orderedFolders(m).flatMap((f) => sheetsInFolder(m, f.id)),
  ...sheetsInFolder(m, null),
];

/** „D.1.1.01 Půdorys 1.NP“ */
export const sheetLabel = (m: Model, s: Sheet): string => `${sheetNumber(m, s)} ${sheetName(m, s)}`.trim();

export const folderLabel = (f: Pick<SheetFolder, 'prefix' | 'name'>): string =>
  `${f.prefix} ${f.name}`.trim();

/** Název souboru bez znaků, které Windows nedovolí, a bez tečky na konci. */
export function fileName(text: string): string {
  const clean = [...text]
    .map((c) => (c < ' ' || '\\/:*?"<>|'.includes(c) ? '-' : c))
    .join('')
    .replace(/\s+/g, ' ')
    .slice(0, 120)
    .replace(/[. ]+$/, '')
    .trim();
  return clean || 'Výkres';
}

/** Stejné názvy rozliší pořadím: „… (2).pdf“ (Windows nerozlišuje velikost písmen). */
function unique(names: readonly string[]): string[] {
  const used = new Set<string>();
  // Vlastní název výkresu má přednost: pořadí nesmí vyjít na název, který už některý výkres má.
  const own = new Set(names.map((n) => n.toLowerCase()));
  return names.map((n) => {
    let name = n;
    for (let k = 2; used.has(name.toLowerCase()) || (k > 2 && own.has(name.toLowerCase())); k++)
      name = `${n} (${k})`;
    used.add(name.toLowerCase());
    return `${name}.pdf`;
  });
}

const projectTitle = (m: Model): string => m.project.name || 'Projekt';

function chosen(m: Model, r: PdfExportRequest): Sheet[] {
  const all = orderedSheets(m);
  if (r.sheetIds) {
    const ids = new Set(r.sheetIds);
    return all.filter((s) => ids.has(s.id));
  }
  return r.folderId === undefined ? all : sheetsInFolder(m, r.folderId);
}

/** Název společného souboru: jeden výkres = jeho číslo a název, celá složka = projekt a složka, jinak projekt. */
function oneFileName(m: Model, sheets: readonly Sheet[]): string {
  const [first] = sheets;
  if (first && sheets.length === 1) return sheetLabel(m, first);
  const folder = first?.folderId ? m.sheetFolders[first.folderId] : undefined;
  const whole = folder && sheets.every((s) => s.folderId === folder.id);
  return `${projectTitle(m)} – ${whole ? folderLabel(folder) : 'výkresy'}`;
}

/** Plán exportu; prázdný výběr = žádný soubor. */
export function pdfExportPlan(m: Model, r: PdfExportRequest): PdfExportPlan {
  const sheets = chosen(m, r);
  const each = (r.files ?? PDF_DEFAULTS.files) === 'each';
  const groups = each ? sheets.map((s) => [s]) : sheets.length ? [sheets] : [];
  const names = unique(groups.map((g) => fileName(oneFileName(m, g))));
  return {
    title: projectTitle(m),
    files: groups.map((g, i) => ({ name: names[i] as string, sheetIds: g.map((s) => s.id) })),
    colors: r.colors ?? PDF_DEFAULTS.colors,
    layers: r.layers ?? PDF_DEFAULTS.layers,
  };
}
