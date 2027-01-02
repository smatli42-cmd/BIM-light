// Tabulka na papíře: kresba je táž jako na výkrese, nad ní leží jen výběr a úchyty (souřadnice v mm papíru). Klik vedle
// tabulky výběr zruší. Dole nápověda a přiblížení.
import type { SchedulePreview, TablePart } from '@bim-light/core';
import { Overlay } from './Overlay.tsx';
import { PaperCanvas } from './PaperCanvas.tsx';
import { usePaperZoom, type PaperZoom } from './use-paper-zoom.ts';
import { partName, type Look } from './use-look.ts';
import { clampScale, percent } from './zoom.ts';
import { PX_PER_PAPER_MM } from '../../render/line-width.ts';

const MARGIN = 10;
const ZOOM_STEP = 1.25;

/** Výřez papíru kolem tabulky i s názvem, široký aspoň `least` mm. */
export function paperBox(v: SchedulePreview, least = 0): SchedulePreview['box'] {
  const left = Math.min(0, v.box.x);
  const right = Math.max(v.box.x + v.box.w, v.places?.width ?? 0);
  const h = v.box.h + 2 * MARGIN;
  return { x: left - MARGIN, y: v.box.y - MARGIN, w: Math.max(least, right - left + 2 * MARGIN), h };
}

const HELP =
  'Klikni na část tabulky a uprav ji nahoře. Hrany sloupců a řádků táhni myší, dvojklik na hranu sloupce ho přizpůsobí textu.';
const HELP_PICKED =
  'Písmo a barvy vybrané části změníš nahoře. Klik vedle tabulky nebo Esc výběr zruší a ukáže čistý vzhled.';
const HELP_PLAIN = 'Karty a legendy berou ze stylu písmo a barvu řádků, obrys, čáry a název.';

const tip = (l: Look, brush: TablePart | null) =>
  l.trial?.tip ??
  (brush
    ? `Klikni na část, která má vypadat jako ${partName(brush)}.`
    : l.pick.part
      ? HELP_PICKED
      : l.view?.places
        ? HELP
        : HELP_PLAIN);

function ZoomBar({ z, box }: { z: PaperZoom; box: SchedulePreview['box'] }) {
  const k = z.place?.k ?? PX_PER_PAPER_MM;
  const step = (by: number) => ({ disabled: clampScale(k * by, box) === k, onClick: () => z.to(k * by) });
  return (
    <span class="tl-inline tl-zoom" role="group" aria-label="Přiblížení">
      <button
        type="button"
        class="btn btn-sm"
        aria-label="Oddálit"
        title="Oddálit (kolečko myši)"
        data-testid="table-look-zoom-out"
        {...step(1 / ZOOM_STEP)}
      >
        −
      </button>
      <button
        type="button"
        class="btn btn-sm tl-percent"
        title="Skutečná velikost na papíře (100 %)"
        data-testid="table-look-zoom-real"
        onClick={() => z.to(PX_PER_PAPER_MM)}
      >
        {percent(k)} %
      </button>
      <button
        type="button"
        class="btn btn-sm"
        aria-label="Přiblížit"
        title="Přiblížit (kolečko myši)"
        data-testid="table-look-zoom-in"
        {...step(ZOOM_STEP)}
      >
        +
      </button>
      <button
        type="button"
        class="btn btn-sm"
        title="Ukáže celou tabulku (dvojklik prostředním tlačítkem)"
        data-testid="table-look-zoom-fit"
        onClick={z.fit}
      >
        Celá tabulka
      </button>
    </span>
  );
}

export function TablePaper({ l, view }: { l: Look; view: SchedulePreview }) {
  const box = paperBox(view);
  // Při tažení hrany papír stojí: zmenšení na celou tabulku by hranu odsunulo zpod myši.
  const held = !!l.trial && !l.trial.styleName;
  const z = usePaperZoom(box, l.style.parts.row.size, held);
  const { place } = z;
  const size = place && { w: Math.floor(box.w * place.k), h: Math.floor(box.h * place.k) };
  const beside = (e: MouseEvent) => {
    if (!(e.target as Element).closest('.tl-paper')) l.clear();
  };
  return (
    <>
      <div class="tl-work" ref={z.ref} data-testid="table-look-work" onClick={beside}>
        {place && size && (
          <div class="tl-desk" style={{ width: `${z.desk.w}px`, height: `${z.desk.h}px` }}>
            <div
              class="tl-paper"
              data-testid="table-look-paper"
              style={{
                left: `${place.left}px`,
                top: `${place.top}px`,
                width: `${size.w}px`,
                height: `${size.h}px`,
              }}
            >
              <PaperCanvas drawing={view.drawing} pens={l.m.display.penTable} box={box} width={size.w} />
              <Overlay l={l} view={view} box={box} />
            </div>
          </div>
        )}
      </div>
      <div class="tl-foot">
        <p class="tl-tip" aria-live="polite" data-testid="table-look-tip">
          {tip(l, l.pick.brush)}
        </p>
        <ZoomBar z={z} box={box} />
      </div>
    </>
  );
}
