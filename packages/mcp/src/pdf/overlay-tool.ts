// pdf_overlay (fronta-nalezu-2 PK2-1): výřez oblasti PDF a přes něj obrysy dílů modelu ve stejném měřítku
// a posunu jako pdf_compare, každý díl barvou podle výsledku a číslem z legendy – kontrola po dílech okem
// vedle čísel z pdf_compare. Zelená = sedí, červená = odchylka, oranžová = bez obrysu výkresu, modrá = zakrytý.
import { cmpShape, framePaper, type CmpModelPart, type RefFrame, type Vec2 } from '@bim-light/core';
import { text, type McpResult } from '../result.ts';
import { compareRun, type ModelOutlines } from './compare-tool.ts';
import { renderRegion, type OverlayShape } from './render.ts';
import type { OpenSheet } from './sheets.ts';

type Status = 'ok' | 'differs' | 'extra' | 'hidden';
const COLOR: Record<Status, string> = {
  ok: '#00a050',
  differs: '#e00000',
  extra: '#ff8c00',
  hidden: '#2060ff',
};
const r1 = (x: number) => Math.round(x * 10) / 10;

interface Result {
  readonly shift: readonly number[];
  readonly pairs: readonly { partId: string; ok: boolean; maxDev: number }[];
  readonly extra: readonly { partId: string }[];
}

/** Výsledek dílu: páry jeho kusů („id#k“) a extra; nejhorší vyhrává. */
function statusOf(p: CmpModelPart, r: Result): { status: Status; maxDev?: number } {
  if (p.hidden) return { status: 'hidden' };
  const mine = (id: string) => id === p.partId || id.startsWith(`${p.partId}#`);
  const pairs = r.pairs.filter((x) => mine(x.partId));
  const maxDev = pairs.length ? Math.max(...pairs.map((x) => x.maxDev)) : undefined;
  const dev = maxDev === undefined ? {} : { maxDev };
  if (pairs.some((x) => !x.ok)) return { status: 'differs', ...dev };
  if (r.extra.some((x) => mine(x.partId))) return { status: 'extra', ...dev };
  return { status: 'ok', ...dev };
}

/** Obrys dílu (viditelné kusy, jinak celý) jako úsečky na papíře: model → výkres (− shift) → papír. */
function shapeOf(p: CmpModelPart, frame: RefFrame, shift: readonly number[], color: string, label: string) {
  const toPaper = (v: Vec2) => framePaper(frame, { x: v.x - (shift[0] ?? 0), y: v.y - (shift[1] ?? 0) });
  const pieces = p.visible?.pieces ?? [p.visible ?? p];
  const shapes = pieces.map(cmpShape);
  const segs = shapes.flatMap((c) => c.segs.map((g) => [toPaper(g.a), toPaper(g.b)] as const));
  const b = shapes[0]?.box;
  const at = b ? toPaper({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }) : undefined;
  return { segs, color, label, ...(at ? { at } : {}) } satisfies OverlayShape;
}

/** Spustí pdf_overlay: obrázek výřezu s díly a legenda (n, díl, stav, maxDev) s výrokem jako pdf_compare. */
export async function overlayTool(
  s: OpenSheet,
  args: Record<string, unknown>,
  model: ModelOutlines,
): Promise<McpResult> {
  const { region, frame, parts, result } = compareRun(s, args, model);
  const legend = parts.map((p, i) => ({ n: i + 1, partId: p.partId, name: p.name, ...statusOf(p, result) }));
  const overlay = parts.map((p, i) =>
    shapeOf(p, frame, result.shift, COLOR[(legend[i] as { status: Status }).status], String(i + 1)),
  );
  const img = await renderRegion(s.doc, {
    page: s.page,
    rect: region.rect,
    overlay,
    ...(typeof args['maxPx'] === 'number' ? { maxPx: args['maxPx'] } : {}),
  });
  const { verdict, match, maxDev, shift } = result;
  const reason = 'reason' in result ? { reason: result.reason } : {};
  const info = { ok: true, sheet: s.id, region: region.id, verdict, match, ...reason, maxDev, shift };
  const caption = { ...info, colors: COLOR, pxPerMm: r1(img.pxPerMm), parts: legend };
  return {
    content: [
      { type: 'image', data: Buffer.from(img.png).toString('base64'), mimeType: 'image/png' },
      text(caption),
    ],
  };
}
