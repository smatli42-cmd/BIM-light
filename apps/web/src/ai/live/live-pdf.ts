// Export PDF od AI v otevřeném programu: plán dá stejný dotaz jako oknu, soubory sestaví vedlejší vlákno. S `path`
// jdou bajty do mostu (ten je uloží), bez ní je stáhne prohlížeč.
import { pdfExportArgs, type PdfFileReply, type PdfReply, type ToolReply } from '@bim-light/core';
import { runPdfExport } from '../../platform/pdf-export.ts';
import type { PdfFileOut } from '../../platform/pdf-worker.ts';
import { savePdf } from '../../session/pdf-export.ts';
import type { Session } from '../../session/session.ts';

function base64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

/** `planned` = odpověď dotazu sheet.exportPdf. */
export async function livePdf(
  s: Session,
  tool: string,
  args: Record<string, unknown>,
  planned: ToolReply,
): Promise<ToolReply> {
  if (!planned.ok) return planned;
  const plan = planned.data as PdfReply;
  const made = await runPdfExport(s.model, plan, () => {}).result;
  if (!made) return { ok: false, error: { code: 'cancelled', message: 'Export PDF byl zrušen' } };
  const toBridge = pdfExportArgs(tool, args)['path'] !== undefined;
  const reply = (f: PdfFileOut, i: number): PdfFileReply => ({
    name: f.name,
    sheetIds: plan.files[i]?.sheetIds ?? [],
    pages: f.pages,
    bytes: f.bytes.length,
    layerNames: f.layers,
    notes: f.notes,
    ...(toBridge && { data: base64(f.bytes) }),
  });
  if (!toBridge) {
    await savePdf(made);
    s.toast(`AI uložila PDF: ${made.map((f) => f.name).join(', ')}`);
  }
  return { ok: true, data: { ...plan, files: made.map(reply) } };
}
