// Kdy se které plátno okna překreslí (revize 58-1, 64-1). Aktivní okno půdorysu se kreslí při každé změně
// (kurzor, přichytávání, zvýraznění). Neaktivní okno půdorysu a okno řezu na kurzoru ani na výřezu aktivního
// okna nezávisí: oznámení „kurzor“ je nepřekreslí. Neaktivní půdorys se navíc při oznámení „stav“ vykreslí
// jen tehdy, když se změnilo něco, co do něj vstupuje (podpis níže). Stejné funkce používá aplikace
// (DrawingCanvas, SectionCanvas) i plátna bez prohlížeče v testech (testing/house-session.ts).
import type { ChangeKind } from '../session/notify.ts';
import { showsHiddenLines } from '../session/hide-line.ts';
import type { Session } from '../session/session.ts';
import { viewDrawing } from './drawings.ts';
import { render, renderPassive } from './renderer.ts';

/**
 * Všechno, co vstupuje do vykreslení neaktivního okna půdorysu: hotová kresba (model, pohled, volby okna),
 * výřez a velikost, podklad, tloušťky čar (tabulka per, měřítko, vlasové čáry) a hustota pixelů obrazovky.
 */
function passiveSignature(s: Session, index: number): readonly unknown[] {
  const w = s.windows[index];
  const view = w ? s.model.views[w.viewId] : undefined;
  if (!w || !view) return [null];
  const v = w.viewport;
  return [
    viewDrawing(s, s.model, view.id),
    ...[v.s, v.ox, v.oy, v.width, v.height],
    s.paper,
    s.screen.trueWeight,
    showsHiddenLines(s, view.id),
    s.model.display.penTable,
    view.scale,
    globalThis.devicePixelRatio || 1,
  ];
}

const same = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Vykreslení okna půdorysu `index`: aktivní okno celé, neaktivní jen kresba – a jen když se změnil jeho
 * podpis. `force` = plátno se smazalo nebo se načetlo písmo (kreslit vždy).
 */
export function planPainter(ctx: CanvasRenderingContext2D, s: Session, index: number) {
  let last: readonly unknown[] | null = null;
  return (force = false) => {
    if (s.active === index) {
      last = null;
      return render(ctx, s);
    }
    const sig = passiveSignature(s, index);
    if (!force && last && same(sig, last)) return;
    last = sig;
    renderPassive(ctx, s, index);
  };
}

/** Týká se oznámení okna půdorysu `index`? Kurzor a výřez jen aktivního okna. */
export const planNeedsPaint = (s: Session, index: number, kind: ChangeKind): boolean =>
  kind === 'state' || s.active === index;

/**
 * Týká se oznámení okna řezu? Jen změna stavu: kurzor a výřez půdorysu do řezu nevstupují, vlastní myš
 * a kolečko si okno řezu překresluje samo.
 */
export const sectionNeedsPaint = (kind: ChangeKind): boolean => kind === 'state';
