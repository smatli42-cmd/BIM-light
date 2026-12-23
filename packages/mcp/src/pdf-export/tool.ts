// Volání sheet.exportPdf přes most: v režimu souboru PDF sestaví most, v připojeném programu stránka (ve vedlejším
// vlákně) a most ho jen uloží. Bez path v programu soubory stáhne prohlížeč uživatele.
import { pdfExportArgs, type AiSession, type PdfReply, type ToolReply } from '@bim-light/core';
import { FileError } from '../files.ts';
import { error, text as content, type McpResult } from '../result.ts';
import type { CoreCall } from '../standards-tools.ts';
import { buildPdfReply, checkFolder, savePdfFiles } from './host.ts';

/** Export celé sady počítá i 3D kresby: delší čekání na stránku (ms). */
export const PDF_TIMEOUT_MS = 300_000;

type Args = Record<string, unknown>;

const text = (data: PdfReply): McpResult => ({ content: [content(data)] });

const failed = (r: ToolReply): McpResult => error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');

async function guarded(run: () => Promise<McpResult>): Promise<McpResult> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof FileError) return error('file', e.message);
    throw e;
  }
}

/** Projekt otevřený jako soubor. */
export const exportFromFile = (session: AiSession, tool: string, args: Args): Promise<McpResult> =>
  guarded(async () => {
    const r = session.call(tool, args);
    if (!r.ok) return failed(r);
    const plan = r.data as PdfReply;
    const { path, overwrite } = pdfExportArgs(tool, args);
    const names = plan.files.map((f) => f.name);
    const folder = checkFolder(path, names, overwrite === true);
    return text(savePdfFiles(folder, await buildPdfReply(session.model, plan)));
  });

/** Připojený program: stránka s path vrátí bajty, bez něj soubory stáhne sama. */
export const exportFromApp = (call: CoreCall, tool: string, args: Args): Promise<McpResult> =>
  guarded(async () => {
    const { path, overwrite } = pdfExportArgs(tool, args);
    if (path !== undefined) checkFolder(path, [], true);
    const r = await call(tool, args);
    if (!r.ok) return failed(r);
    const reply = r.data as PdfReply;
    if (path === undefined) return text(reply);
    const folder = checkFolder(
      path,
      reply.files.map((f) => f.name),
      overwrite === true,
    );
    return text(savePdfFiles(folder, reply));
  });
