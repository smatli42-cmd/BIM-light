// Export PDF od AI (sheet.exportPdf): dotaz vrátí jen plán, soubory sestaví hostitel – program ve vedlejším vlákně,
// most k AI v Node. Tady je společné poznání volání a tvar výsledku.
import { EXPORT_PDF } from '../queries/sheet-export.ts';
import type { PdfExportPlan, PdfPlanFile } from '../sheet/export-plan.ts';

/** Hotový soubor PDF ve výsledku pro AI; `data` (base64) jen na cestě ze stránky do mostu. */
export interface PdfFileReply extends PdfPlanFile {
  readonly pages: number;
  readonly bytes: number;
  readonly layerNames: readonly string[];
  readonly notes: readonly string[];
  readonly data?: string;
  /** Kam se soubor uložil. */
  readonly saved?: string;
}
export interface PdfReply extends Omit<PdfExportPlan, 'files'> {
  readonly files: readonly PdfFileReply[];
}

/** Je volání export PDF (přímo, nebo přes command.run)? */
export const isPdfExport = (tool: string, args: Readonly<Record<string, unknown>>): boolean =>
  tool === EXPORT_PDF || (tool === 'command.run' && args['name'] === EXPORT_PDF);

/** Parametry exportu z volání (u command.run vnořené v args). */
export function pdfExportArgs(
  tool: string,
  args: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  const inner = tool === 'command.run' ? args['args'] : args;
  return inner && typeof inner === 'object' ? (inner as Record<string, unknown>) : {};
}
