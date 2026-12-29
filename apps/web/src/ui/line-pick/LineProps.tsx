// Vlastnosti čáry jako v AutoCADu (ED2b, vzor CADcraft „Vlastnosti“): Barva, Hladina, Typ čáry, Tloušťka čáry,
// výchozí „Dle hladiny“. Stejná pole pro vybranou kresbu i pro novou kresbu (info box nástroje, panel
// Vlastnosti okna Editoru 2D). Hodnoty: číslo pera, id typu čáry, barva, id hladiny; null = Dle hladiny.
import type { LineType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { ColorPicker, LayerPicker, LineTypePicker, WidthPicker } from './LinePickers.tsx';

export interface LinePatch {
  pen?: number | null;
  lineType?: LineType | null;
  color?: string | null;
}

export function LinePropRows(p: {
  s: Session;
  /** undefined = vybraná kresba má různé hodnoty. */
  v: {
    pen: number | null | undefined;
    lineType: LineType | null | undefined;
    color: string | null | undefined;
  };
  prefix: string;
  /** Hladina: hodnota a změna; `empty` = popisek bez hladiny (nová kresba: aktuální hladina pohledu). */
  layer?: { value: string | null | undefined; empty?: string; on: (id: string | null) => void };
  on: (patch: LinePatch) => void;
}) {
  return (
    <div class="line-props" data-testid={`${p.prefix}-line-props`}>
      <span class="lp-name">Barva</span>
      <ColorPicker value={p.v.color} testid={`${p.prefix}-color`} on={(color) => p.on({ color })} />
      {p.layer && (
        <>
          <span class="lp-name">Hladina</span>
          <LayerPicker
            s={p.s}
            value={p.layer.value}
            testid={`${p.prefix}-layer`}
            {...(p.layer.empty && { empty: p.layer.empty })}
            on={p.layer.on}
          />
        </>
      )}
      <span class="lp-name">Typ čáry</span>
      <LineTypePicker
        value={p.v.lineType}
        testid={`${p.prefix}-linetype`}
        on={(t) => p.on({ lineType: t as LineType | null })}
      />
      <span class="lp-name">Tloušťka čáry</span>
      <WidthPicker s={p.s} value={p.v.pen} testid={`${p.prefix}-width`} on={(pen) => p.on({ pen })} />
    </div>
  );
}
