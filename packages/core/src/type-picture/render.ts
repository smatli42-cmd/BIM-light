// Kresba obrázku volby typu (požadavek uživatele 2026-12-09): kopie vzoru s typem projektu, řez nebo půdorys
// výřezu (regions.ts) stejným jádrem jako výkres (drawSection / drawView přes funkci grafiky, základy 4, 11,
// 32) a navrch obrys toho, co volba mění. Obrys nemá pevnou barvu: kreslí se barvou `currentColor`, kterou
// určí motiv rozhraní (zvýraznění), stejně jako aktivní prvek v obrázku krovu. Nic se neukládá.
import { sectionCreate } from '../commands/section/section.ts';
import type { Drawing } from '../drawing/primitives.ts';
import { drawingToSvg } from '../drawing/svg.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { MAIN_MODEL, type Model } from '../model/types.ts';
import { railingGeometry } from '../railing/geometry.ts';
import { railingSolids } from '../railing/solids.ts';
import { convexCut, convexProjection } from '../section/convex-solids.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { stairAllSolids } from '../stair/solids-all.ts';
import type { StairSolid } from '../stair/solids.ts';
import type { DisplaySettings } from '../style/types.ts';
import { drawView } from '../view/draw-view.ts';
import { regionFrame, type Box, type PictureRegion, type RegionFrame } from './regions.ts';
import { sampleStair } from './sample.ts';

/** Co obrázek zvýrazní: díl skladby, tělesa schodiště podle klíče, díly zábradlí podle druhu. */
export type PictureHighlight =
  | { readonly kind: 'part'; readonly partId: string }
  | { readonly kind: 'stair'; readonly match: readonly string[] }
  | { readonly kind: 'railing'; readonly match: readonly string[] };

const PICTURE_ID = '__type_picture__';
/** 1 mm na papíře = 96 / 25,4 px; obrázek se kreslí dvojnásobně a zobrazí v polovině (ostré čáry). */
const PX_PER_PAPER_MM = 96 / 25.4;
const SCALES = [5, 10, 20, 25, 50, 100, 200];

/** Poměr šířky a výšky obrázku – všechny obrázky stejně velké, výřez se rozšíří kolem středu. */
const ASPECT = 4 / 3;

export function fitAspect(b: Box, aspect: number): Box {
  const w = b.max.x - b.min.x;
  const h = b.max.y - b.min.y;
  const cx = (b.min.x + b.max.x) / 2;
  const cy = (b.min.y + b.max.y) / 2;
  const W = Math.max(w, h * aspect) / 2;
  const H = Math.max(h, w / aspect) / 2;
  return { min: { x: cx - W, y: cy - H }, max: { x: cx + W, y: cy + H } };
}

/** Měřítko, ve kterém se výřez vejde do obrázku zobrazeného v polovině šířky. */
export function pictureScale(b: Box, widthPx: number): number {
  const paper = widthPx / 2 / PX_PER_PAPER_MM;
  const need = (b.max.x - b.min.x) / paper;
  return SCALES.find((s) => s >= need) ?? 200;
}

export interface Rendered {
  readonly drawing: Drawing;
  readonly box: Box;
  /** Obrysy zvýraznění v souřadnicích výkresu. */
  readonly highlight: readonly (readonly Vec2[])[];
}

/** Čím obrázek kreslí: nastavení zobrazení projektu a jeho styl. */
export interface Look {
  readonly display: DisplaySettings;
  readonly styleId: string;
}

/** Kopie vzoru bez zábradlí (obrázek schodiště je čistší). */
const withoutRailings = (m: Model): Model => ({ ...m, railings: {} });

function solidsFor(m: Model, h: PictureHighlight): StairSolid[] {
  if (h.kind === 'railing') {
    const r = Object.values(m.railings ?? {})[0];
    const g = r && railingGeometry(m, r);
    if (!g || typeof g === 'string') return [];
    return railingSolids(g.parts).filter((x) => h.match.includes(x.key.split(':')[0] ?? ''));
  }
  const all = stairAllSolids(m, sampleStair(m));
  if (h.kind === 'part') return all.filter((x) => x.partId === h.partId);
  if (h.match.includes('all')) return all;
  return all.filter((x) => x.key.split(':').some((k) => h.match.includes(k)));
}

function renderSection(m: Model, f: RegionFrame, look: Look, scale: number, h: PictureHighlight | null) {
  const line = f.line;
  if (!line) throw new Error('Obrázek volby: výřez řezu bez čáry');
  const ctx = { newId: () => PICTURE_ID, variant: MAIN_MODEL };
  const r = sectionCreate.run(m, { ...line, scale, depth: f.depth ?? null, name: 'Obrázek volby' }, ctx);
  const sec = r.model.sections[PICTURE_ID as Id];
  if (!sec) throw new Error('Obrázek volby: řez se nepodařilo vytvořit');
  const own = { ...sec, styleId: look.styleId, local: { detail: 'fine' as const } };
  const model = { ...r.model, display: look.display, sections: { ...r.model.sections, [own.id]: own } };
  const drawing = drawSection(model, own.id);
  if (!h) return { drawing, highlight: [] };
  const fr = effectiveFrame(model.sectionPresets, own);
  const solids = solidsFor(m, h);
  const cut = convexCut('hl', '', solids, fr, own.range).flatMap((p) => p.shapes.map((x) => x.outer));
  const shapes = cut.length
    ? cut
    : convexProjection('hl', solids, fr, own.range).flatMap((p) => p.shapes.map((x) => x.outer));
  return { drawing, highlight: shapes };
}

function renderPlan(m: Model, f: RegionFrame, look: Look, scale: number): Drawing {
  const v = Object.values(m.views).find((x) => x.storeyId === sampleStair(m).storeyId);
  if (!v) throw new Error('Obrázek volby: vzor nemá půdorys');
  const local = { detail: 'fine' as const };
  const view = { ...v, id: PICTURE_ID, styleId: look.styleId, crop: f.box, scale, temporary: null, local };
  return drawView({ ...m, display: look.display, views: { ...m.views, [PICTURE_ID]: view } }, PICTURE_ID);
}

/** Kresba výřezu kopie vzoru se zvýrazněním; chyba = text. */
export function renderRegion(
  sample: Model,
  region: PictureRegion,
  look: Look,
  widthPx: number,
  h: PictureHighlight | null,
): Rendered | string {
  const raw = regionFrame(sample, region);
  if (typeof raw === 'string') return raw;
  const f = { ...raw, box: fitAspect(raw.box, ASPECT) };
  const m = f.railing ? sample : withoutRailings(sample);
  const scale = pictureScale(f.box, widthPx);
  if (f.kind === 'plan') return { drawing: renderPlan(m, f, look, scale), box: f.box, highlight: [] };
  const r = renderSection(m, f, look, scale, h);
  return { ...r, box: f.box };
}

const num = (v: number) => (Math.round(v * 10) / 10).toString();

/** SVG obrázku: kresba jádra a navrch obrysy zvýraznění barvou motivu (currentColor). */
export function renderedSvg(display: DisplaySettings, r: Rendered, widthPx: number) {
  const out = drawingToSvg(r.drawing, { pens: display.penTable, box: r.box, widthPx });
  if (!r.highlight.length) return out;
  const k = out.width / Math.max(1, r.box.max.x - r.box.min.x);
  const at = (p: Vec2) => `${num((p.x - r.box.min.x) * k)} ${num((r.box.max.y - p.y) * k)}`;
  const d = r.highlight
    .filter((ring) => ring.length >= 3)
    .map((ring) => `M${ring.map(at).join('L')}Z`)
    .join('');
  const g =
    `<g data-highlight="1" fill="currentColor" fill-opacity="0.35" stroke="currentColor" ` +
    `stroke-width="3" stroke-linejoin="round"><path d="${d}"/></g>`;
  return { ...out, svg: out.svg.replace(/<\/svg>$/, `${g}</svg>`) };
}
