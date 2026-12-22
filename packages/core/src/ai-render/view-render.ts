// Obrázek libovolného pohledu projektu pro AI (dotaz drawing.render › viewId, průzkum pult recepce přes MCP
// 2026-12-17): půdorys podlaží, řez / pohled, výkres místnosti nebo výkaz / legenda podle id. Kresba je táž
// jako na výkresovém listu a na webu (sheet/source → drawView / drawSection / drawScheduleTable, funkce
// grafiky); tady se jen převede na SVG. Výřez = výřez pohledu, jinak obálka kresby s okrajem.
import { exactDrawings } from '../view-3d-drawing/source.ts';
import { drawingToSvg } from '../drawing/svg.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import {
  envelope,
  scaleLabel,
  SOURCE_KIND_LABEL,
  sourceBox,
  sourceDrawing,
  sourceInfo,
} from '../sheet/source.ts';
import type { SheetSourceKind } from '../sheet/types.ts';
import { drawView } from '../view/draw-view.ts';

export interface ViewRenderInput {
  readonly viewId: Id;
  /** Okraj kolem kresby v mm na papíře (u pohledu s výřezem se nepřidává). */
  readonly marginMm: number;
  readonly widthPx: number;
}

export interface ViewRenderResult {
  readonly kind: SheetSourceKind;
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly caption: string;
}

/** Druh pohledu podle id (pohled podlaží, řez / pohled, výkres místnosti, výkaz / legenda, 3D pohled); null = není. */
export function sourceKindOf(m: Model, id: Id): SheetSourceKind | null {
  if (m.views[id]) return 'view';
  if (m.sections[id]) return 'section';
  if (m.roomElevations[id]) return 'roomElevation';
  if (m.schedules[id]) return 'schedule';
  if (m.views3d[id]) return 'view3d';
  return null;
}

const nameOf = (m: Model, kind: SheetSourceKind, id: Id): string =>
  (kind === 'view' ? m.views[id]?.name : sourceInfo(m, { kind, id })?.name) ?? id;

/** Měřítko v popisku obrázku: „ (1:50)“, „ (perspektiva)“, u výkazu nic. */
function scaleNote(m: Model, kind: SheetSourceKind, id: Id, scale: number): string {
  const text = kind === 'view' ? `1:${scale}` : scaleLabel(sourceInfo(m, { kind, id }) ?? { scale });
  return text && ` (${text})`;
}

export interface ViewRenderError {
  readonly code: 'not-found' | 'invalid';
  readonly message: string;
}

const invalid = (message: string): ViewRenderError => ({ code: 'invalid', message });

/** Obrázek pohledu jako SVG; při chybě kód a text chyby. */
export function renderSource(
  m: Model,
  p: ViewRenderInput,
  pens = m.display.penTable,
): ViewRenderResult | ViewRenderError {
  const kind = sourceKindOf(m, p.viewId);
  if (!kind)
    return {
      code: 'not-found',
      message: `Pohled ${p.viewId} neexistuje (půdorys, řez, výkres místnosti, výkaz ani 3D pohled)`,
    };
  // Pracovní (neuložený) pohled podlaží list nekreslí; pro AI ho nakreslíme stejnou funkcí.
  const d =
    kind === 'view' ? drawView(m, p.viewId) : exactDrawings(() => sourceDrawing(m, { kind, id: p.viewId }));
  if (!d) return invalid(`Pohled ${p.viewId} nejde nakreslit`);
  const crop = kind === 'view' ? m.views[p.viewId]?.crop : null;
  const env =
    crop ?? (kind === 'view3d' ? exactDrawings(() => sourceBox(m, { kind, id: p.viewId })) : envelope(d));
  if (!env) return invalid(`Pohled „${nameOf(m, kind, p.viewId)}“ je prázdný`);
  const pad = crop ? 0 : p.marginMm * d.scale;
  const box = {
    min: { x: env.min.x - pad, y: env.min.y - pad },
    max: { x: env.max.x + pad, y: env.max.y + pad },
  };
  const out = drawingToSvg(d, { pens, box, widthPx: p.widthPx });
  const scale = scaleNote(m, kind, p.viewId, d.scale);
  const skipped = d.skipped?.length ? `, vynecháno vadných prvků: ${d.skipped.length}` : '';
  const caption = `${SOURCE_KIND_LABEL[kind]} „${nameOf(m, kind, p.viewId)}“${scale}; ${d.primitives.length} prvků kresby${skipped}`;
  return { kind, ...out, scale: d.scale, caption };
}
