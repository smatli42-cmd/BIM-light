// Ukázkový dům v sezení s „plátny“ bez prohlížeče: stejné překreslování jako DrawingCanvas a SectionCanvas
// (render/window-paint.ts), jen bez čekání na snímek obrazovky. Pro testy překreslování.
import { buildSample, findSample, sequentialIds, type Id, type Model } from '@bim-light/core';
import { Viewport } from '../canvas/viewport.ts';
import { Controller, type RawPointer } from '../interaction/controller.ts';
import { planNeedsPaint, planPainter, sectionNeedsPaint } from '../render/window-paint.ts';
import { onHistoryStep } from '../session/history.ts';
import { Session } from '../session/session.ts';
import { SectionInput } from '../ui/section/section-input.ts';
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

/** Plátno řezu: překreslí se při změně stavu sezení (ne při pohybu kurzoru); `input` je jeho obsluha myši. */
export function attachSection(s: Session, sectionId: Id, index = 1) {
  const ctx = fakeCtx();
  const canvas = fakeCanvas();
  Object.assign(ctx, { canvas });
  const v = new Viewport();
  const input = new SectionInput(s, sectionId, v);
  const paint = sectionPainter({ canvas, s, v, input, index, onCard: () => undefined }, ctx, sectionId);
  paint();
  const offHistory = onHistoryStep(s, () => input.modelChanged());
  const offPaint = s.subscribe((kind) => sectionNeedsPaint(kind) && paint());
  return { ctx, canvas, v, input, paint, off: () => (offHistory(), offPaint()) };
}

/** První svislý řez ukázkového domu. */
export function houseSection(m: Model): Id {
  const sec = Object.values(m.sections).find((x) => x.kind === 'section');
  if (!sec) throw new Error('Ukázkový dům nemá řez');
  return sec.id;
}

export const houseSession = (): Session => new Session(houseModel());
