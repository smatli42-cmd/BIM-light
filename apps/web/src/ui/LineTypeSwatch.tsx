// Náhled typu čáry (katalog-typu-car): úsečka se vzorem z knihovny jádra v mm na papíře (1,5× zvětšeno),
// přizpůsobeným délce náhledu, takže začíná i končí čárkou jako na výkresu.
import { lineDashMm, lineTypeDef } from '@bim-light/core';
import { PX_PER_PAPER_MM } from '../render/primitives.ts';

const PX_PER_MM = PX_PER_PAPER_MM * 1.5;

/** `pxPerMm` = měřítko náhledu (výběr typu čáry ED2b: menší, ať se vejdou aspoň dvě periody vzoru). */
export function LineTypeSwatch(props: { lineType: string; width?: number; pxPerMm?: number }) {
  const w = props.width ?? 72;
  const k = props.pxPerMm ?? PX_PER_MM;
  const dash = lineDashMm(props.lineType, (w - 4) / k).map((d) => d * k);
  return (
    <svg
      class="line-swatch"
      width={w}
      height={10}
      data-testid="line-type-swatch"
      data-line-type={props.lineType}
      aria-label={lineTypeDef(props.lineType).name}
    >
      <line
        x1={2}
        y1={5}
        x2={w - 2}
        y2={5}
        stroke="currentColor"
        stroke-width={1.5}
        stroke-dasharray={dash.length ? dash.join(' ') : undefined}
      />
    </svg>
  );
}
