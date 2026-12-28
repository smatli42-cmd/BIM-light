// Ukázkový dům v sezení s „plátny“ bez prohlížeče: stejné překreslování jako DrawingCanvas a SectionCanvas
// (render/window-paint.ts), jen bez čekání na snímek obrazovky. Pro testy překreslování.
import { buildSample, findSample, sequentialIds, type Id, type Model } from '@bim-light/core';
import { Viewport } from '../canvas/viewport.ts';
import { Controller, type RawPointer } from '../interaction/controller.ts';
import { attachSurface, SectionSurface } from '../interaction/section/surface.ts';
import { planNeedsPaint, planPainter, sectionNeedsPaint } from '../render/window-paint.ts';
import { onHistoryStep } from '../session/history.ts';
import { Session } from '../session/session.ts';
import { sectionPainter } from '../ui/section/section-paint.ts';
import { fakeCanvas, fakeCtx } from './fake-canvas.ts';

let house: Model | null = null;

/** Model ukázkového domu (staví se jednou, model je neměnný). */
export function houseModel(): Model {
  const sample = findSample('dum');
  if (!sample) throw new Error('Ukázka „dum“ chybí');
  return (house ??= buildSample(sample, sequentialIds()));
}

/** Poloha myši na plátně (levé tlačítko, bez kláves). */
export const at = (x: number, y: number): RawPointer => ({
  x,
  y,
  button: 0,
  shift: false,
  ctrl: false,
  alt: false,
});

/**
 * Plátno půdorysu okna `index`: překresluje se stejně jako DrawingCanvas (aktivní okno při každé změně,
 * neaktivní jen při změně toho, co do něj vstupuje); `paint(true)` = vynucené vykreslení (změna velikosti).
 */
export function attachPlan(s: Session, index = 0) {
  const ctx = fakeCtx();
  const paint = planPainter(ctx, s, index);
  paint(true);
  const off = s.subscribe((kind) => planNeedsPaint(s, index, kind) && paint());
  return { ctx, paint, controller: new Controller(s), off };
}

/** Plátno řezu se svou plochou interakce: překresluje se stejně jako SectionCanvas, jen bez čekání na snímek. */
export function attachSection(s: Session, sectionId: Id, index = 1) {
  const ctx = fakeCtx();
  const canvas = fakeCanvas();
  const v = new Viewport();
  const surface: SectionSurface = new SectionSurface(s, sectionId, v, () => paint());
  const controller = new Controller(s, surface);
  const paint = sectionPainter(
    { canvas, s, v, index, surface, panning: () => controller.panning },
    ctx,
    sectionId,
  );
  paint();
  const offs = [
    onHistoryStep(s, () => surface.modelChanged()),
    s.subscribe((kind) => sectionNeedsPaint(kind) && paint(false)),
    attachSurface(s, index, surface),
  ];
  return { ctx, canvas, v, surface, controller, paint, off: () => offs.forEach((off) => off()) };
}

/** První svislý řez ukázkového domu. */
export function houseSection(m: Model): Id {
  const sec = Object.values(m.sections).find((x) => x.kind === 'section');
  if (!sec) throw new Error('Ukázkový dům nemá řez');
  return sec.id;
}

export const houseSession = (): Session => new Session(houseModel());
